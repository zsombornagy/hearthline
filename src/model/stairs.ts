import { rotate, sub } from './geometry';
import { STOREY, type Stair, type Vec2 } from './types';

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
