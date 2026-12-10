/**
 * The land beyond the plot. It starts at the height of the plot's edge, so
 * a hill raised at the edge carries on outside, then settles into gentle
 * rolling ground further away.
 */
import { terrainHeight } from './terrain';
import type { Terrain, Vec2 } from './types';

/** How far out the land reaches, in metres from the centre. */
export const SURROUND = 320;
/** Distance over which the edge's height fades out. */
const EDGE_FADE = 25;
/** Distance over which the rolling hills come in. */
const HILLS_IN = 20;
const HILL_HEIGHT = 1.6;

const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
const ease = (t: number) => t * t * (3 - 2 * t);

/** Smooth value noise between −1 and 1. */
function valueNoise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ease(x - i);
  const v = ease(y - j);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Rolling ground: broad hills with smaller bumps on them, between −1 and 1. */
export const hills = (p: Vec2) => (valueNoise(p.x / 28, p.y / 28) * 0.75 + valueNoise(p.x / 9 + 17, p.y / 9 - 5) * 0.25);

/** Distance from the plot's edge, 0 inside. */
export function outside(t: Terrain, p: Vec2) {
  const half = t.size / 2;
  return Math.hypot(Math.max(0, Math.abs(p.x) - half), Math.max(0, Math.abs(p.y) - half));
}

/**
 * Ground height anywhere: the plot's own inside, continued and then rolling
 * outside around `base`, the height of the plot's zero (below the house when
 * it is lifted, above it when it is dug in).
 */
export function landHeight(t: Terrain, p: Vec2, base = 0) {
  const d = outside(t, p);
  const edge = terrainHeight(t, p);
  if (d === 0) return edge;
  return base + (edge - base) * Math.exp(-d / EDGE_FADE) + hills(p) * HILL_HEIGHT * ease(Math.min(1, d / HILLS_IN));
}

/** Grid lines across the land: the plot's own vertices, then wider steps out to SURROUND. */
export function surroundLines(t: Terrain): number[] {
  const half = t.size / 2;
  const cell = t.size / (t.res - 1);
  const out: number[] = [];
  let step = cell;
  for (let at = half + step; at < SURROUND; at += step) {
    out.push(at);
    step = Math.min(step * 1.12, 12);
  }
  out.push(SURROUND);
  const inner = Array.from({ length: t.res }, (_, i) => (i / (t.res - 1) - 0.5) * t.size);
  return [...out.map((x) => -x).reverse(), ...inner, ...out];
}
