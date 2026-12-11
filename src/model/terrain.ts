import { clamp } from './geometry';
import type { Terrain, Vec2 } from './types';

export const GROUND_COVERS = ['grass', 'soil', 'gravel', 'paving'] as const;

export function createTerrain(size = 60, res = 121): Terrain {
  return { size, res, heights: new Array(res * res).fill(0), paint: new Array(res * res).fill(0) };
}

export const vertexPosition = (t: Terrain, i: number, j: number): Vec2 => ({
  x: (i / (t.res - 1) - 0.5) * t.size,
  y: (j / (t.res - 1) - 0.5) * t.size,
});

/** Bilinear height lookup. */
export function terrainHeight(t: Terrain, p: Vec2) {
  const fx = clamp((p.x / t.size + 0.5) * (t.res - 1), 0, t.res - 1.001);
  const fy = clamp((p.y / t.size + 0.5) * (t.res - 1), 0, t.res - 1.001);
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const h = (a: number, b: number) => t.heights[b * t.res + a];
  const u = fx - i;
  const w = fy - j;
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w;
}

export type BrushMode = 'raise' | 'lower' | 'smooth' | 'flatten' | 'paint';

/** Change the terrain around `at`. Flatten pulls the ground towards `level`, normally the house's. */
export function applyBrush(t: Terrain, at: Vec2, radius: number, mode: BrushMode, strength: number, cover = 0, level = 0): Terrain {
  const heights = t.heights.slice();
  const paint = t.paint.slice();
  const cell = t.size / (t.res - 1);
  const ci = Math.round((at.x / t.size + 0.5) * (t.res - 1));
  const cj = Math.round((at.y / t.size + 0.5) * (t.res - 1));
  const r = Math.ceil(radius / cell);
  for (let j = Math.max(0, cj - r); j <= Math.min(t.res - 1, cj + r); j++) {
    for (let i = Math.max(0, ci - r); i <= Math.min(t.res - 1, ci + r); i++) {
      const p = vertexPosition(t, i, j);
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (d > radius) continue;
      const k = j * t.res + i;
      const falloff = 0.5 + 0.5 * Math.cos((d / radius) * Math.PI);
      if (mode === 'paint') paint[k] = cover;
      else if (mode === 'raise' || mode === 'lower') {
        heights[k] = clamp(heights[k] + (mode === 'raise' ? 1 : -1) * strength * falloff, -3, 6);
      } else if (mode === 'flatten') heights[k] = level + (heights[k] - level) * (1 - falloff * 0.5);
      else {
        const n = [k - 1, k + 1, k - t.res, k + t.res].map((q) => t.heights[q] ?? t.heights[k]);
        heights[k] += (n.reduce((s, x) => s + x, 0) / 4 - heights[k]) * falloff;
      }
      heights[k] = Math.round(heights[k] * 1000) / 1000;
    }
  }
  return { ...t, heights, paint };
}

type V3 = { x: number; y: number; z: number };

const ranges = new WeakMap<number[], [number, number]>();
/** Lowest and highest point of the ground, remembered per heights array. */
function heightRange(t: Terrain): [number, number] {
  let r = ranges.get(t.heights);
  if (!r) {
    r = [Infinity, -Infinity];
    for (const h of t.heights) r = [Math.min(r[0], h), Math.max(r[1], h)];
    ranges.set(t.heights, r);
  }
  return r;
}

/**
 * How far along a ray (in multiples of `d`) it first comes down onto the
 * plot's ground, or null if it misses. Walks the height grid in half-cell steps
 * and then narrows the crossing down, which is far cheaper than testing each
 * of the ground's triangles. Plan x and y are the scene's x and z.
 */
export function rayToTerrain(t: Terrain, o: V3, d: V3): number | null {
  const half = t.size / 2;
  const [low, high] = heightRange(t);
  let t0 = 0;
  let t1 = Infinity;
  // Keep the part of the ray over the plot and between its lowest and highest ground.
  for (const [start, dir, min, max] of [[o.x, d.x, -half, half], [o.z, d.z, -half, half], [o.y, d.y, low - 0.01, high + 0.01]]) {
    if (Math.abs(dir) < 1e-12) {
      if (start < min || start > max) return null;
      continue;
    }
    const a = (min - start) / dir;
    const b = (max - start) / dir;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  if (!(t0 <= t1) || !Number.isFinite(t1)) return null;
  const above = (s: number) => o.y + d.y * s - terrainHeight(t, { x: o.x + d.x * s, y: o.z + d.z * s });
  const cell = t.size / (t.res - 1);
  const steps = Math.min(4000, Math.max(1, Math.ceil((Math.hypot(d.x, d.z) * (t1 - t0)) / (cell / 2))));
  // Seen from below, the ground is not hit, as with a one-sided mesh.
  if (above(t0) < 0) return null;
  let prev = t0;
  for (let i = 1; i <= steps; i++) {
    const s = t0 + ((t1 - t0) * i) / steps;
    if (above(s) <= 0) {
      let a = prev;
      let b = s;
      for (let k = 0; k < 24; k++) {
        const m = (a + b) / 2;
        if (above(m) > 0) a = m;
        else b = m;
      }
      return b;
    }
    prev = s;
  }
  return null;
}
