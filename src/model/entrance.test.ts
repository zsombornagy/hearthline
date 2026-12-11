import { describe, expect, it } from 'vitest';
import { addRectangleRoom } from './edits';
import { approach, doorSymbol, doorways, mainEntrance } from './entrance';
import { placeItem } from './placement';
import { createFloor } from './project';
import { sampleProject } from './sample';
import type { Floor, Opening } from './types';

/** A 6 × 4 m room with a door on its bottom (y = 0) wall. */
function house(doors: Partial<Opening>[]): Floor {
  const floor = addRectangleRoom(createFloor(0), { x: 0, y: 0 }, { x: 6, y: 4 });
  const bottom = floor.walls.find((w) => w.a.y === 0 && w.b.y === 0)!;
  const openings = doors.map((d, i) => ({ id: `o${i}`, wallId: bottom.id, kind: 'door' as const, style: 'interior', offset: 1.5 + i * 2, width: 0.9, height: 2.1, sill: 0, flip: false, ...d }));
  return { ...floor, openings };
}

describe('doors from above', () => {
  it('finds which way is out of an outside door', () => {
    const [d] = doorways(house([{}]));
    expect(d.out).toEqual({ x: 0, y: -1 });
    expect(d.centre.y).toBe(0);
  });

  it('prefers a front door, then the widest door, and never a garage door if there is another', () => {
    expect(mainEntrance(house([{ width: 0.9 }, { style: 'front' }]))!.opening.id).toBe('o1');
    expect(mainEntrance(house([{ width: 0.8 }, { width: 1.2 }]))!.opening.id).toBe('o1');
    expect(mainEntrance(house([{ style: 'garage', width: 2.4 }, { width: 0.8 }]))!.opening.id).toBe('o1');
    expect(mainEntrance(createFloor(0))).toBeUndefined();
  });

  it('finds the front door of the sample house', () => {
    expect(mainEntrance(sampleProject().floors[0])!.opening.style).toBe('front');
  });

  it('draws a swinging door as its leaf and a quarter-circle arc, a double door twice', () => {
    const [single] = doorways(house([{}]));
    const lines = doorSymbol(single);
    expect(lines).toHaveLength(2);
    const [hinge, tip] = lines[0];
    expect(Math.hypot(tip.x - hinge.x, tip.y - hinge.y)).toBeCloseTo(0.9);
    const [french] = doorways(house([{ style: 'french', width: 1.7 }]));
    expect(doorSymbol(french)).toHaveLength(4);
    const [sliding] = doorways(house([{ style: 'garage', width: 2.4 }]));
    expect(doorSymbol(sliding)).toHaveLength(1);
  });

  it('stands a walker outside the door, facing it', () => {
    const [d] = doorways(house([{}]));
    const { at, facing } = approach(d, 4.5);
    expect(at.y).toBeCloseTo(-4.5);
    expect(facing).toEqual({ x: 0, y: 1 });
  });
});

describe('deep things on walls', () => {
  it('keeps a balcony on its wall when dragged by its middle', () => {
    const floor = addRectangleRoom(createFloor(0), { x: 0, y: 0 }, { x: 6, y: 4 });
    const balcony = { size: [3, 1.05, 1.5] as [number, number, number], mount: 'wall' as const, height: 0 };
    // The middle of a 1.5 m deep balcony is 0.85 m from the wall's centre line.
    const placed = placeItem(floor, balcony, () => undefined, { x: 3, y: -0.85 }, 0, { ceiling: 2.8 });
    expect(placed).not.toBeNull();
    expect(placed!.y).toBeCloseTo(-0.1 - 0.75 - 0.002);
  });
});
