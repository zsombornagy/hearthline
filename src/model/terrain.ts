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
