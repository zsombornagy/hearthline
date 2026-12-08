/** Where a wall end goes when drawing: wall ends, the grid, straight lines and other walls. */
import { add, dist, dot, lineIntersect, mul, projectOnSegment, snap, sub, v } from './geometry';
import type { Vec2, Wall } from './types';
import { nearestWall } from './walls';

export const GRID = 0.25;
const END_REACH = 0.3;
const WALL_REACH = 0.2;
/** How far off a straight line (as a fraction of the length) still counts as straight. */
const STRAIGHT = Math.tan((6 * Math.PI) / 180);

const DIRECTIONS = [v(1, 0), v(0, 1), v(Math.SQRT1_2, Math.SQRT1_2), v(Math.SQRT1_2, -Math.SQRT1_2)];

/** The 0°, 45° or 90° line through `from` that `raw` lies close to. */
function straightLine(raw: Vec2, from: Vec2): Vec2 | null {
  const d = sub(raw, from);
  const l = Math.hypot(d.x, d.y);
  if (l < 1e-6) return null;
  for (const dir of DIRECTIONS) {
    const along = dot(d, dir);
    const off = Math.abs(d.x * dir.y - d.y * dir.x);
    if (off <= Math.abs(along) * STRAIGHT) return dir;
  }
  return null;
}

/**
 * Snap a point while drawing walls. `from` is the start of the wall being
 * drawn, if any. Wall ends win, then a straight line from `from`, then the
 * grid. Close to an existing wall the point moves onto it, keeping to the
 * grid or the straight line where the two meet.
 */
export function snapWallPoint(walls: Wall[], raw: Vec2, from: Vec2 | null): Vec2 {
  let best: Vec2 | null = null;
  for (const w of walls) for (const end of [w.a, w.b]) if (dist(raw, end) < END_REACH && (!best || dist(raw, end) < dist(raw, best))) best = end;
  if (best) return best;

  const dir = from && straightLine(raw, from);
  let p: Vec2;
  if (dir && from) {
    const along = dot(sub(raw, from), dir);
    // Axis-aligned lines keep to the grid; diagonals keep their length to the grid.
    p = dir.x === 0 || dir.y === 0 ? add(from, mul(dir, snap(along, GRID))) : add(from, mul(dir, snap(along, GRID * Math.SQRT2)));
  } else p = v(snap(raw.x, GRID), snap(raw.y, GRID));

  const near = nearestWall(walls, raw, WALL_REACH);
  if (!near) return p;
  const { wall } = near;
  const wd = sub(wall.b, wall.a);
  if (dir && from) {
    // Where the straight line meets the wall.
    const hit = lineIntersect(from, dir, wall.a, wd);
    if (hit && hit.u >= 0 && hit.u <= 1 && dist(hit.point, raw) < WALL_REACH * 2) return hit.point;
  }
  // The point on the wall closest to the grid point, or failing that, to the cursor.
  const onWall = projectOnSegment(p, wall.a, wall.b);
  if (onWall.distance < GRID) {
    // On an axis-aligned wall this lands on a grid line; on a slanted one, try the grid line crossings.
    const crossings = [v(1, 0), v(0, 1)].flatMap((axis) => {
      const hit = lineIntersect(p, axis, wall.a, wd);
      return hit && hit.u >= 0 && hit.u <= 1 ? [hit.point] : [];
    });
    const options = [onWall.point, ...crossings].filter((q) => Math.abs(q.x - snap(q.x, GRID)) < 1e-6 || Math.abs(q.y - snap(q.y, GRID)) < 1e-6);
    const pick = (options.length ? options : [onWall.point]).reduce((a, b) => (dist(a, raw) <= dist(b, raw) ? a : b));
    if (dist(pick, raw) < GRID * 1.5) return pick;
  }
  return near.point;
}
