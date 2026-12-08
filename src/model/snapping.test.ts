import { describe, expect, it } from 'vitest';
import { snapWallPoint } from './snapping';
import type { Wall } from './types';

const wall = (ax: number, ay: number, bx: number, by: number): Wall => ({ id: `w${ax}${ay}${bx}${by}`, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2, matA: '', matB: '' });
const walls = [wall(0, 0, 6, 0), wall(6, 0, 6, 4), wall(0, 0, 3, 3)];

describe('wall snapping', () => {
  it('keeps to the grid in open space', () => {
    expect(snapWallPoint(walls, { x: 2.13, y: 2.9 }, null)).toEqual({ x: 2.25, y: 3 });
  });

  it('snaps to wall ends first', () => {
    expect(snapWallPoint(walls, { x: 5.8, y: 3.85 }, null)).toEqual({ x: 6, y: 4 });
  });

  it('lands on a grid line when touching a straight wall', () => {
    const p = snapWallPoint(walls, { x: 2.37, y: 0.12 }, null);
    expect(p.y).toBeCloseTo(0);
    expect(p.x).toBeCloseTo(2.25);
  });

  it('keeps a wall straight when it ends on another wall', () => {
    // Drawing straight down from (2, 3) towards the bottom wall, slightly off.
    const p = snapWallPoint(walls, { x: 2.08, y: 0.13 }, { x: 2, y: 3 });
    expect(p.x).toBeCloseTo(2);
    expect(p.y).toBeCloseTo(0);
  });

  it('meets a slanted wall where the straight line crosses it', () => {
    const p = snapWallPoint(walls, { x: 1.6, y: 1.45 }, { x: 1.5, y: 3.5 });
    expect(p.x).toBeCloseTo(1.5);
    expect(p.y).toBeCloseTo(1.5);
  });

  it('locks to 45 degrees', () => {
    const p = snapWallPoint([], { x: 2.05, y: 1.93 }, { x: 0, y: 0 });
    expect(p.x).toBeCloseTo(p.y);
  });
});
