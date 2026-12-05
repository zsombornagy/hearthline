import { add, cross, dot, norm, perp, rectCorners, rotate, sub, v, mul, snap } from './geometry';
import { findRooms, roomAt } from './rooms';
import { STOREY, type Floor, type Stair, type Vec2, type Wall } from './types';
import { wallLength } from './walls';

export const STAIR_STEPS = 16;
export const STAIR_TREAD = 0.27;
export const STAIR_RUN = STAIR_STEPS * STAIR_TREAD;
export const STAIR_RISE = STOREY / STAIR_STEPS;

/**
 * Local frame: the stair climbs towards +z (plan +y), starting at -RUN/2.
 * Returns the height above the lower floor, or null outside the footprint.
 */
export function stairHeightAt(stair: Stair, p: Vec2): number | null {
  const q = rotate(sub(p, stair), -stair.rot);
  if (Math.abs(q.x) > stair.width / 2 || Math.abs(q.y) > STAIR_RUN / 2) return null;
  return ((q.y + STAIR_RUN / 2) / STAIR_RUN) * STOREY;
}

/** Slide a stair flush against a wall that runs alongside it. */
export function snapStair(floor: Floor, stair: Stair, reach = 0.4): Stair {
  const axis = rotate(v(0, 1), stair.rot);
  let best: { shift: Vec2; by: number } | null = null;
  for (const w of floor.walls) {
    const d = norm(sub(w.b, w.a));
    if (Math.abs(cross(d, axis)) > 0.05) continue;
    const along = dot(sub(stair, w.a), d);
    if (along < -STAIR_RUN / 2 || along > wallLength(w) + STAIR_RUN / 2) continue;
    const n = perp(d);
    const offset = dot(sub(stair, w.a), n);
    const wanted = Math.sign(offset || 1) * (w.thickness / 2 + stair.width / 2 + 0.005);
    const by = Math.abs(wanted - offset);
    if (by < reach && (!best || by < best.by)) best = { shift: mul(n, wanted - offset), by };
  }
  return best ? { ...stair, ...add(stair, best.shift) } : stair;
}

/** Does any wall (ignoring doorways) enter this rectangle in the stair's frame? */
function walled(floor: Floor, stair: Stair, halfWidth: number, from: number, to: number, doorsOpen: boolean) {
  return floor.walls.some((w: Wall) => {
    const L = wallLength(w);
    const steps = Math.ceil(L / 0.05);
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * L;
      const q = rotate(sub(add(w.a, mul(sub(w.b, w.a), t / L)), stair), -stair.rot);
      const reach = w.thickness / 2 - 0.02;
      if (Math.abs(q.x) >= halfWidth + reach || q.y <= from - reach || q.y >= to + reach) continue;
      if (doorsOpen && floor.openings.some((o) => o.wallId === w.id && o.kind === 'door' && Math.abs(o.offset - t) < o.width / 2)) continue;
      return true;
    }
    return false;
  });
}

const LANDING = 0.5;

/** Why a stair cannot go here, or null when it fits. `upper` is the floor it leads to. */
export function stairProblem(lower: Floor, upper: Floor, stair: Stair): string | null {
  const half = stair.width / 2 - 0.03;
  const run = STAIR_RUN / 2;
  if (walled(lower, stair, half, -run + 0.03, run - 0.03, false) || walled(upper, stair, half, -run + 0.03, run - 0.03, false)) return 'A wall runs through the stairs.';
  if (walled(lower, stair, 0.2, -run - LANDING, -run, true)) return 'Leave room to step on at the bottom.';
  if (walled(upper, stair, 0.2, run, run + LANDING, true)) return 'Leave room to step off at the top.';
  const top = add(stair, rotate(v(0, run + 0.3), stair.rot));
  if (!roomAt(findRooms(upper.walls), top)) return 'The top of the stairs must arrive inside the house.';
  const clash = lower.stairs.some((o) => {
    if (o.id === stair.id) return false;
    const corners = rectCorners(stair, stair.width - 0.06, STAIR_RUN - 0.06, stair.rot);
    const other = rectCorners(o, o.width - 0.06, STAIR_RUN - 0.06, o.rot);
    return corners.some((c) => stairHeightAt(o, c) !== null) || other.some((c) => stairHeightAt(stair, c) !== null) || Math.hypot(o.x - stair.x, o.y - stair.y) < 0.8;
  });
  return clash ? 'Another staircase is in the way.' : null;
}

export const quarterTurn = (rot: number, direction: number) => snap(rot + (direction * Math.PI) / 2, Math.PI / 2);
