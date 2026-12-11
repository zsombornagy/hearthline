import { describe, expect, it } from 'vitest';
import { BALL_R, kick, moving, roll, type Ball, type Pitch } from './ball';
import type { Wall } from './types';

const wall = (id: string, ax: number, ay: number, bx: number, by: number): Wall => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2, matA: 'plasterWhite', matB: 'plasterWhite' });
const open: Pitch = { walls: [], openings: [], solids: [], goals: [] };
const run = (b: Ball, pitch: Pitch, seconds = 10) => {
  let goals = 0;
  for (let t = 0; t < seconds; t += 0.01) if (roll(b, 0.01, pitch)) goals++;
  return goals;
};

describe('kicking a ball', () => {
  it('is kicked only when you walk into it', () => {
    const b: Ball = { x: 0, y: 0.3, vx: 0, vy: 0 };
    expect(kick(b, { x: 0, y: 0 }, { x: 0, y: -2 })).toBe(false);
    expect(kick(b, { x: 0, y: -2 }, { x: 0, y: 2 })).toBe(false);
    expect(kick(b, { x: 0, y: 0 }, { x: 0, y: 2.4 })).toBe(true);
    expect(b.vy).toBeGreaterThan(4);
    // Running kicks harder.
    const c: Ball = { x: 0, y: 0.3, vx: 0, vy: 0 };
    kick(c, { x: 0, y: 0 }, { x: 0, y: 4.6 });
    expect(c.vy).toBeGreaterThan(b.vy);
  });

  it('rolls, slows down and stops', () => {
    const b: Ball = { x: 0, y: 0, vx: 5, vy: 0 };
    run(b, open);
    expect(moving(b)).toBe(false);
    expect(b.x).toBeGreaterThan(3);
    expect(b.x).toBeLessThan(15);
  });

  it('bounces off a wall but rolls through a doorway in it', () => {
    const pitch: Pitch = { ...open, walls: [wall('w', 2, -5, 2, 5)] };
    const b: Ball = { x: 0, y: 0, vx: 4, vy: 0 };
    run(b, pitch);
    expect(b.x).toBeLessThan(2 - 0.1 - BALL_R + 1e-6);
    const door: Pitch = { ...pitch, openings: [{ id: 'd', wallId: 'w', kind: 'door', style: 'panel', offset: 5, width: 0.9, height: 2.1, sill: 0, flip: false }] };
    const c: Ball = { x: 0, y: 0, vx: 4, vy: 0 };
    run(c, door);
    expect(c.x).toBeGreaterThan(2.2);
  });

  it('scores through the mouth of a goal and is caught by the net', () => {
    // A goal at the origin facing +y: its mouth is along y = 0.6.
    const goals = [{ x: 0, y: 0, rot: 0, hw: 1.46, hd: 0.6 }];
    const b: Ball = { x: 0, y: 4, vx: 0, vy: -7 };
    expect(run(b, { ...open, goals })).toBe(1);
    expect(Math.abs(b.y)).toBeLessThan(0.6);
    // From behind, the net sends it back: no goal.
    const c: Ball = { x: 0, y: -4, vx: 0, vy: 7 };
    expect(run(c, { ...open, goals })).toBe(0);
    expect(c.y).toBeLessThan(-0.6);
  });

  it('stays on the plot outdoors', () => {
    const b: Ball = { x: 0, y: 0, vx: 30, vy: 0 };
    run(b, { ...open, bounds: 10 });
    expect(b.x).toBeLessThanOrEqual(10 - BALL_R);
  });
});
