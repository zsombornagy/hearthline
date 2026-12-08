/** In-ground pools cut the ground and the ground-floor slab where they sit. */
import { add, rotate, v } from './geometry';
import type { Item, Vec2 } from './types';

/** Width of the stone edge around the water. */
export const COPING = 0.3;

export interface PoolRect {
  x: number;
  y: number;
  rot: number;
  /** Half width and half depth of the opening, inside the coping. */
  hw: number;
  hd: number;
}

type Lookup = (id: string) => { size: [number, number, number]; pool?: number } | undefined;

export function poolRects(items: Item[], lookup: Lookup): PoolRect[] {
  const list: PoolRect[] = [];
  for (const item of items) {
    const def = lookup(item.catalogId);
    if (!def?.pool) continue;
    list.push({ x: item.x, y: item.y, rot: item.rot, hw: def.size[0] / 2 - COPING, hd: def.size[2] / 2 - COPING });
  }
  return list;
}

/** Corners of the opening, counter-clockwise. */
export const poolOutline = (r: PoolRect): Vec2[] =>
  [v(-r.hw, -r.hd), v(r.hw, -r.hd), v(r.hw, r.hd), v(-r.hw, r.hd)].map((p) => add(r, rotate(p, r.rot)));
