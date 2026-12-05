/** Cutting convex pieces out of floor polygons (stairwells, rooms inside rooms). */
import { cross, polygonArea, sub } from './geometry';
import type { Vec2 } from './types';

/** Keep the part of a convex polygon on one side of the line through a and b. */
function halfPlane(poly: Vec2[], a: Vec2, b: Vec2, sign: 1 | -1): Vec2[] {
  const side = (p: Vec2) => sign * cross(sub(b, a), sub(p, a));
  const out: Vec2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const s = side(p);
    const t = side(q);
    if (s >= 0) out.push(p);
    if ((s > 0 && t < 0) || (s < 0 && t > 0)) {
      const k = s / (s - t);
      out.push({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
    }
  });
  return out;
}

const solid = (p: Vec2[]) => p.length > 2 && Math.abs(polygonArea(p)) > 1e-6;
const wound = (p: Vec2[]) => (polygonArea(p) < 0 ? [...p].reverse() : p);

/** Convex polygon minus convex cutter, as a list of convex polygons. */
export function subtractConvex(poly: Vec2[], cutter: Vec2[]): Vec2[][] {
  const cut = wound(cutter);
  const pieces: Vec2[][] = [];
  let rest = wound(poly);
  for (let i = 0; i < cut.length; i++) {
    const a = cut[i];
    const b = cut[(i + 1) % cut.length];
    const outside = halfPlane(rest, a, b, -1);
    if (solid(outside)) pieces.push(outside);
    rest = halfPlane(rest, a, b, 1);
    // Nothing overlaps the cutter, so leave the polygon whole.
    if (!solid(rest)) return [poly];
  }
  return pieces;
}

export const subtractAll = (pieces: Vec2[][], cutters: Vec2[][]) => cutters.reduce((list, c) => list.flatMap((p) => subtractConvex(p, c)), pieces);
