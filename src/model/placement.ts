import { add, mul, rectCorners, pointInRect, snap, v } from './geometry';
import type { Floor, Item, Vec2 } from './types';
import { nearestWall, wallNormal } from './walls';

export type Mount = 'floor' | 'wall' | 'ceiling' | 'surface' | 'rug';

export interface Footprint {
  size: [number, number, number];
  mount: Mount;
  /** Default base height for wall-mounted items. */
  height?: number;
  /** Height of the top surface that small objects can stand on. */
  surface?: number;
}

export interface Placement {
  x: number;
  y: number;
  rot: number;
  elevation: number;
}

/** Rotation that makes an item's front (+y in plan) face along n. */
export const facing = (n: Vec2) => Math.atan2(-n.x, n.y);

export function placeItem(
  floor: Floor,
  def: Footprint,
  lookup: (id: string) => Footprint | undefined,
  at: Vec2,
  rot: number,
  options: { free?: boolean; ignoreId?: string; ceiling: number },
): Placement | null {
  const [w, h, d] = def.size;
  const grid = options.free ? 0.01 : 0.05;
  let p = v(snap(at.x, grid), snap(at.y, grid));

  if (def.mount === 'wall') {
    // Deep pieces such as balconies are dragged by their middle, which sits
    // half their depth out from the wall, so reach that much further.
    const hit = nearestWall(floor.walls, at, 0.8 + d / 2);
    if (!hit) return null;
    const n = mul(wallNormal(hit.wall), hit.side);
    p = add(hit.point, mul(n, hit.wall.thickness / 2 + d / 2 + 0.002));
    return { x: p.x, y: p.y, rot: facing(n), elevation: def.height ?? 1.2 };
  }

  if (def.mount === 'floor' && !options.free) {
    const hit = nearestWall(floor.walls, at, d / 2 + 0.35);
    // Large pieces back onto the nearest wall.
    if (hit && Math.max(w, d) > 0.4) {
      const n = mul(wallNormal(hit.wall), hit.side);
      const q = add(hit.point, mul(n, hit.wall.thickness / 2 + d / 2 + 0.005));
      return { x: q.x, y: q.y, rot: facing(n), elevation: 0 };
    }
  }

  let elevation = 0;
  if (def.mount === 'ceiling') elevation = options.ceiling - h;
  if (def.mount === 'surface') {
    for (const item of floor.items) {
      if (item.id === options.ignoreId) continue;
      const other = lookup(item.catalogId);
      if (other?.surface && pointInRect(p, item, sizeOf(item, other)[0], sizeOf(item, other)[2], item.rot)) {
        elevation = Math.max(elevation, item.elevation + other.surface);
      }
    }
  }
  return { x: p.x, y: p.y, rot, elevation };
}

/** An item's width, height and depth: the catalogue's, or its own for resized pieces. */
export const sizeOf = (item: { size?: [number, number] }, def: Footprint): [number, number, number] =>
  item.size ? [item.size[0], def.size[1], item.size[1]] : def.size;

export const itemCorners = (item: Item, def: Footprint) => {
  const [w, , d] = sizeOf(item, def);
  return rectCorners(item, w, d, item.rot);
};
