/** Moving a wall sideways, with the walls joined to it stretching to follow. */
import { itemDef } from '../catalog/catalog';
import { add, cross, mul, norm, same, sub } from './geometry';
import { DEFAULT_FLOOR, findRooms, roomFloorMaterial, roomFloorTint } from './rooms';
import type { Floor, Vec2, Wall } from './types';
import { MIN_WALL, wallLength, wallNormal } from './walls';

const key = (p: Vec2) => `${Math.round(p.x * 100)},${Math.round(p.y * 100)}`;

/** The picked wall and every wall continuing it in a straight line. */
export function straightRun(walls: Wall[], id: string): Wall[] {
  const start = walls.find((w) => w.id === id);
  if (!start) return [];
  const d = norm(sub(start.b, start.a));
  const onLine = (w: Wall) => Math.abs(cross(norm(sub(w.b, w.a)), d)) < 1e-3 && Math.abs(cross(sub(w.a, start.a), d)) < 0.01;
  const run = [start];
  for (let grew = true; grew; ) {
    grew = false;
    for (const w of walls) {
      if (run.includes(w) || !onLine(w)) continue;
      if (run.some((r) => same(r.a, w.a) || same(r.a, w.b) || same(r.b, w.a) || same(r.b, w.b))) {
        run.push(w);
        grew = true;
      }
    }
  }
  return run;
}

/**
 * Move the straight run of walls through `id` by `offset` metres along the
 * wall's normal. Walls meeting the run stretch so that rooms stay closed.
 * Returns the floor unchanged if that would squash a wall.
 */
export function moveWallLine(floor: Floor, id: string, offset: number): Floor {
  const wall = floor.walls.find((w) => w.id === id);
  if (!wall || Math.abs(offset) < 1e-6) return floor;
  const shift = mul(wallNormal(wall), offset);
  const run = new Set(straightRun(floor.walls, id).map((w) => w.id));
  const moved = new Map<string, Vec2>();
  for (const w of floor.walls) if (run.has(w.id)) for (const p of [w.a, w.b]) moved.set(key(p), add(p, shift));
  const to = (p: Vec2) => moved.get(key(p)) ?? p;
  const walls = floor.walls.map((w) => (run.has(w.id) || moved.has(key(w.a)) || moved.has(key(w.b)) ? { ...w, a: to(w.a), b: to(w.b) } : w));
  if (walls.some((w, i) => w !== floor.walls[i] && wallLength(w) < MIN_WALL)) return floor;

  // Openings keep their place along walls that only moved; on stretched walls they keep their distance from the fixed end.
  const openings = floor.openings.flatMap((o) => {
    const i = floor.walls.findIndex((w) => w.id === o.wallId);
    const before = floor.walls[i];
    const after = walls[i];
    if (!before || before === after || run.has(before.id)) return [o];
    const startMoved = moved.has(key(before.a));
    const offsetAlong = startMoved ? o.offset + wallLength(after) - wallLength(before) : o.offset;
    const half = o.width / 2 + 0.08 + after.thickness / 2;
    if (offsetAlong < half || offsetAlong > wallLength(after) - half) return [];
    return [{ ...o, offset: offsetAlong }];
  });

  // Rooms keep their floor finish: match each room to itself by its corners.
  const roomKey = (poly: Vec2[], map: (p: Vec2) => Vec2) => poly.map((p) => key(map(p))).sort().join('|');
  const after = findRooms(walls);
  const roomStyles = findRooms(floor.walls).flatMap((room) => {
    const material = roomFloorMaterial(floor, room);
    const tint = roomFloorTint(floor, room);
    const match = after.find((r) => roomKey(r.polygon, (p) => p) === roomKey(room.polygon, to));
    return match && (material !== DEFAULT_FLOOR || tint) ? [{ at: match.inner, floor: material, ...(tint ? { tint } : {}) }] : [];
  });

  // Things hung on the moved walls go with them.
  const items = floor.items.map((it) => {
    if (itemDef(it.catalogId)?.mount !== 'wall') return it;
    const host = floor.walls.find((w) => run.has(w.id) && Math.abs(cross(norm(sub(w.b, w.a)), sub(it, w.a))) < w.thickness / 2 + 0.3);
    return host && isBetween(it, host) ? { ...it, ...add(it, shift) } : it;
  });
  return { ...floor, walls, openings, roomStyles, items };
}

const isBetween = (p: Vec2, w: Wall) => {
  const d = sub(w.b, w.a);
  const t = ((p.x - w.a.x) * d.x + (p.y - w.a.y) * d.y) / (d.x * d.x + d.y * d.y);
  return t >= 0 && t <= 1;
};
