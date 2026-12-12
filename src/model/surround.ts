/**
 * The land beyond the plot. It starts at the height of the plot's edge, so
 * a hill raised at the edge carries on outside, then settles into the shape
 * of the chosen surroundings (places.ts) further away.
 */
import { placeOf } from './places';
import { terrainHeight } from './terrain';
import type { Terrain, Vec2 } from './types';

/** How far out the land reaches, in metres from the centre. */
export const SURROUND = 320;
/** Distance over which the edge's height fades out. */
const EDGE_FADE = 25;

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
  // A hill at the edge does not carry on into the sea, nor a hole drain it.
  const carry = Math.exp(-d / EDGE_FADE) * (1 - (place.wet?.(p) ?? 0));
  return base + (edge - base) * carry + place.height(p, d);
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
