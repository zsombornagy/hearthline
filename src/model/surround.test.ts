import { describe, expect, it } from 'vitest';
import { applyBrush, createTerrain, terrainHeight, vertexPosition } from './terrain';
import { hills } from './places';
import { landHeight, outside, SURROUND, surroundLines } from './surround';

describe('the land around the plot', () => {
  const raised = applyBrush(createTerrain(), { x: 30, y: 0 }, 6, 'raise', 2);

  it('meets the plot at the same height all along its edge', () => {
    for (let j = 0; j < raised.res; j++) {
      const p = vertexPosition(raised, raised.res - 1, j);
      expect(landHeight(raised, { x: p.x + 1e-9, y: p.y })).toBeCloseTo(terrainHeight(raised, p), 6);
    }
  });

  it('carries a hill at the edge on outside, fading with distance', () => {
    const edge = terrainHeight(raised, { x: 30, y: 0 });
    expect(edge).toBeGreaterThan(0.5);
    const near = landHeight(raised, { x: 31, y: 0 });
    expect(Math.abs(near - edge)).toBeLessThan(0.2);
    const far = landHeight(raised, { x: 200, y: 0 });
    expect(Math.abs(far - hills({ x: 200, y: 0 }) * 1.6)).toBeLessThan(0.01);
  });

  it('rolls gently and the same way every time', () => {
    const flat = createTerrain();
    let lo = Infinity;
    let hi = -Infinity;
    for (let x = 40; x < 300; x += 3.7) {
      const h = landHeight(flat, { x, y: 77 });
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
      expect(landHeight(flat, { x, y: 77 })).toBe(h);
    }
    expect(hi - lo).toBeGreaterThan(0.5);
    expect(Math.max(-lo, hi)).toBeLessThanOrEqual(1.6);
  });

  it('is flat right at the edge of an untouched plot', () => {
    expect(landHeight(createTerrain(), { x: 30.5, y: 3 })).toBeCloseTo(0, 2);
    expect(outside(createTerrain(), { x: 10, y: 10 })).toBe(0);
  });

  it('lays its grid on the plot vertices and out to the horizon', () => {
    const t = createTerrain();
    const lines = surroundLines(t);
    expect(lines[0]).toBe(-SURROUND);
    expect(lines.at(-1)).toBe(SURROUND);
    for (let i = 0; i < t.res; i++) expect(lines).toContain(vertexPosition(t, i, 0).x);
    for (let i = 1; i < lines.length; i++) expect(lines[i]).toBeGreaterThan(lines[i - 1]);
  });
});
