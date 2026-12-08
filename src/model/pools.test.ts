import { describe, expect, it } from 'vitest';
import { COPING, poolOutline, poolRects } from './pools';
import type { Item } from './types';

const item = (catalogId: string, x: number, y: number, rot = 0): Item => ({ id: catalogId + x, catalogId, x, y, rot, elevation: 0, variant: 0 });
const lookup = (id: string) => (id === 'pool' ? { size: [8.6, 0.05, 4.6] as [number, number, number], pool: 1.5 } : { size: [1, 1, 1] as [number, number, number] });

describe('pools', () => {
  it('cuts only for pool items, inside the coping', () => {
    const rects = poolRects([item('sofa', 0, 0), item('pool', 2, 3)], lookup);
    expect(rects).toEqual([{ x: 2, y: 3, rot: 0, hw: 4.3 - COPING, hd: 2.3 - COPING }]);
  });

  it('turns the opening with the item', () => {
    const [r] = poolRects([item('pool', 0, 0, Math.PI / 2)], lookup);
    const xs = poolOutline(r).map((p) => Math.abs(p.x));
    const ys = poolOutline(r).map((p) => Math.abs(p.y));
    expect(Math.max(...xs)).toBeCloseTo(2);
    expect(Math.max(...ys)).toBeCloseTo(4);
  });
});
