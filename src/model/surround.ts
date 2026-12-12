/**
 * The land beyond the plot. It starts at the height of the plot's edge, so
 * a hill raised at the edge carries on outside, then settles into the shape
 * of the chosen surroundings (places.ts) further away.
 */
import { ramp, placeOf } from './places';
import { terrainHeight } from './terrain';
import type { Terrain, Vec2 } from './types';

/** How far out the land reaches, in metres from the centre. */
export const SURROUND = 320;
/** Distance over which the edge's height fades out. */
const EDGE_FADE = 25;
/** Width of the slope out of a hole dug at the edge, where there is water beyond. */
const BANK = 1.5;

/** Distance from the plot's edge, 0 inside. */
export function outside(t: Terrain, p: Vec2) {
  const half = t.size / 2;
  return Math.hypot(Math.max(0, Math.abs(p.x) - half), Math.max(0, Math.abs(p.y) - half));
}

/**
 * Ground height anywhere: the plot's own inside, continued and then rolling
 * outside around `base`, the height of the plot's zero (below the house when
 * it is lifted, above it when it is dug in), in the shape of `surroundings`.
 */
export function landHeight(t: Terrain, p: Vec2, base = 0, surroundings?: string) {
  const d = outside(t, p);
  const edge = terrainHeight(t, p);
  if (d === 0) return edge;
  const place = placeOf(surroundings);
  const own = base + place.height(p, d);
  // A hill at the edge does not carry on into the sea.
  const carry = Math.exp(-d / EDGE_FADE) * (1 - (place.wet?.(p) ?? 0));
  const h = own + (edge - base) * carry;
  if (!place.water) return h;
  // Nor does a hole: the land climbs out of it before the water starts, which would hang in the air otherwise.
  const bank = Math.min(own, base + place.water.level + 0.1);
  return Math.max(h, edge + (bank - edge) * ramp(0, BANK, d));
}

const grids = new Map<string, number[]>();

/**
 * Height of the ground as it is drawn: outside, flat triangles between the
 * grid lines, which cut across sharp crests by metres. What stands or walks
 * out there goes by this, so it neither floats nor sinks in.
 */
export function drawnHeight(t: Terrain, p: Vec2, base = 0, surroundings?: string) {
  if (outside(t, p) === 0) return terrainHeight(t, p);
  const { step } = placeOf(surroundings);
  const key = `${t.size}:${t.res}:${step}`;
  let lines = grids.get(key);
  if (!lines) grids.set(key, (lines = surroundLines(t, step)));
  const [x0, x1, u] = cellOf(lines, p.x);
  const [y0, y1, w] = cellOf(lines, p.y);
  const at = (x: number, y: number) => landHeight(t, { x, y }, base, surroundings);
  // The two triangles Ground.tsx makes of each cell.
  const b = at(x1, y0);
  const c = at(x0, y1);
  if (u + w <= 1) {
    const a = at(x0, y0);
    return a + (b - a) * u + (c - a) * w;
  }
  const d = at(x1, y1);
  return d + (c - d) * (1 - u) + (b - d) * (1 - w);
}

/** The grid lines on either side of `x`, and how far along it is between them. */
function cellOf(lines: number[], x: number): [number, number, number] {
  let lo = 0;
  let hi = lines.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lines[mid] <= x) lo = mid;
    else hi = mid;
  }
  return [lines[lo], lines[hi], Math.min(1, Math.max(0, (x - lines[lo]) / (lines[hi] - lines[lo])))];
}

/** Grid lines across the land: the plot's own vertices, then wider steps out to SURROUND. */
export function surroundLines(t: Terrain, longest = 12): number[] {
  const half = t.size / 2;
  const cell = t.size / (t.res - 1);
  const out: number[] = [];
  let step = cell;
  for (let at = half + step; at < SURROUND; at += step) {
    out.push(at);
    step = Math.min(step * 1.12, longest);
  }
  out.push(SURROUND);
  const inner = Array.from({ length: t.res }, (_, i) => (i / (t.res - 1) - 0.5) * t.size);
  return [...out.map((x) => -x).reverse(), ...inner, ...out];
}

/** The heights along the plot's edge, which are all the land outside depends on. */
export function edgeKey(t: Terrain) {
  const r = t.res;
  const h = t.heights;
  const out: number[] = [];
  for (let i = 0; i < r; i++) out.push(h[i], h[(r - 1) * r + i], h[i * r], h[i * r + r - 1]);
  return out.join();
}
