import { describe, expect, it } from 'vitest';
import { itemDef } from '../catalog/catalog';
import { createProject } from './project';
import { seatInFront, seatSpots, yawOf } from './seats';
import type { Item, Project } from './types';

const item = (id: string, catalogId: string, x: number, y: number, rot = 0): Item => ({ id, catalogId, x, y, rot, elevation: 0, variant: 0 });

function withItems(...items: Item[]): Project {
  const p = createProject();
  return { ...p, floors: [{ ...p.floors[0], walls: [], openings: [], items }, ...p.floors.slice(1)] };
}

describe('sitting down in walk mode', () => {
  it('offers each place on a sofa, facing the way it faces', () => {
    const sofa = item('s', 'sofa', 2, 3, Math.PI / 2);
    const spots = seatSpots(sofa, itemDef('sofa')!);
    expect(spots).toHaveLength(3);
    // Turned a quarter, the sofa faces -x.
    expect(spots[0].facing.x).toBeCloseTo(-1);
    expect(spots[1].at.x).toBeLessThan(2);
  });

  it('picks the seat within reach that you are looking at', () => {
    const p = withItems(item('a', 'diningChair', 1, 0), item('b', 'diningChair', -1, 0), item('far', 'armchair', 9, 9));
    expect(seatInFront(p, 0, { x: 0, y: 0 }, { x: 1, y: 0 }, itemDef)?.item.id).toBe('a');
    expect(seatInFront(p, 0, { x: 0, y: 0 }, { x: -1, y: 0 }, itemDef)?.item.id).toBe('b');
    expect(seatInFront(p, 0, { x: 5, y: 5 }, { x: 1, y: 0 }, itemDef)).toBeUndefined();
  });

  it('lies you down on a bed with your head at the pillow end', () => {
    const p = withItems(item('bed', 'bedSingle', 0, 0));
    // From the side, level with the foot of the bed.
    const spot = seatInFront(p, 0, { x: 1.1, y: 0.8 }, { x: -1, y: 0 }, itemDef)!;
    expect(spot.spec.lie).toBe(true);
    expect(spot.at.y).toBeLessThan(-0.5);
  });

  it('turns plan directions into walk-mode yaw', () => {
    // Walk mode moves forward along (-sin yaw, -cos yaw).
    for (const yaw of [0, 1, -2, 3]) {
      const back = yawOf({ x: -Math.sin(yaw), y: -Math.cos(yaw) });
      expect(Math.cos(back - yaw)).toBeCloseTo(1);
    }
  });
});
