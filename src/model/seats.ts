/** Sitting and lying on furniture in walk mode: finding the seat in front of you, and where your eyes go. */
import { add, rotate, sub } from './geometry';
import { sizeOf, type Footprint } from './placement';
import type { Item, Project, Vec2 } from './types';

export interface SeatSpec {
  y: number;
  spots?: number[];
  z?: number;
  lie?: boolean;
  swing?: { rope: number };
}

type Lookup = (id: string) => (Footprint & { name: string; seat?: SeatSpec }) | undefined;

export interface SeatSpot {
  item: Item;
  name: string;
  spec: SeatSpec;
  /** Where the seat is, in plan. */
  at: Vec2;
  /** The way the seat faces, in plan. */
  facing: Vec2;
}

/** How far from the edge of a piece you can be and still sit on it. */
export const REACH = 0.9;
/** Eye height above the seat when sitting, and above the mattress when lying. */
export const SITTING_EYE = 0.72;
export const LYING_EYE = 0.14;

/** Every place to sit on one item, in plan. */
export function seatSpots(item: Item, def: NonNullable<ReturnType<Lookup>>): SeatSpot[] {
  const spec = def.seat;
  if (!spec) return [];
  const facing = rotate({ x: 0, y: 1 }, item.rot);
  // Lying down puts your head near the back, on the pillow.
  const z = spec.lie ? -sizeOf(item, def)[2] / 2 + 0.45 : (spec.z ?? 0);
  return (spec.spots ?? [0]).map((x) => ({ item, name: def.name, spec, at: add(item, rotate({ x, y: z }, item.rot)), facing }));
}

/**
 * The seat to take from `at` looking along `ahead`: of the pieces within
 * reach, the nearest place, favouring the one you are looking at.
 */
export function seatInFront(project: Project, floor: number, at: Vec2, ahead: Vec2, lookup: Lookup): SeatSpot | undefined {
  let best: SeatSpot | undefined;
  let bestScore = Infinity;
  for (const item of project.floors[floor]?.items ?? []) {
    const def = lookup(item.catalogId);
    if (!def?.seat) continue;
    // Within reach of its edge, so a bed can be lain on from either side.
    const [w, , depth] = sizeOf(item, def);
    const l = rotate(sub(at, item), -item.rot);
    if (Math.hypot(Math.max(0, Math.abs(l.x) - w / 2), Math.max(0, Math.abs(l.y) - depth / 2)) > REACH) continue;
    for (const spot of seatSpots(item, def)) {
      const to = sub(spot.at, at);
      const d = Math.hypot(to.x, to.y);
      const looking = d < 1e-6 ? 1 : (to.x * ahead.x + to.y * ahead.y) / d;
      const score = d - 0.6 * looking;
      if (score < bestScore) {
        bestScore = score;
        best = spot;
      }
    }
  }
  return best;
}

/** Camera yaw for looking along a plan direction, as walk mode measures it. */
export const yawOf = (dir: Vec2) => Math.atan2(-dir.x, -dir.y);
