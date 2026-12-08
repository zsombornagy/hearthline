import { describe, expect, it } from 'vitest';
import { createFloor } from './project';
import { findRooms, paintRoom, roomAt, roomFloorMaterial } from './rooms';
import { addWall, wallNormal } from './walls';
import { moveWallLine, straightRun } from './wallDrag';
import type { Floor, Vec2 } from './types';

const P = { thickness: 0.2, matA: 'x', matB: 'y' };
function house(): Floor {
  let f = createFloor(0);
  for (const [a, b] of [[[0, 0], [8, 0]], [[8, 0], [8, 5]], [[8, 5], [0, 5]], [[0, 5], [0, 0]], [[4, 0], [4, 5]]] as [number[], number[]][]) {
    f = addWall(f, { x: a[0], y: a[1] }, { x: b[0], y: b[1] }, P);
  }
  return f;
}
const at = (f: Floor, p: Vec2) => roomAt(findRooms(f.walls), p)!;

describe('dragging a wall', () => {
  it('moves the whole straight run, even where other walls split it', () => {
    const f = house();
    const bottom = f.walls.find((w) => w.a.y === 0 && w.b.y === 0)!;
    // The partition at x = 4 splits the bottom wall in two.
    expect(straightRun(f.walls, bottom.id)).toHaveLength(2);
  });

  it('stretches the joined walls so rooms stay closed', () => {
    const f = house();
    const partition = f.walls.find((w) => w.a.x === 4 && w.b.x === 4)!;
    // Offsets run along the wall normal; flip it so +1 means one metre towards -x.
    const sign = -wallNormal(partition).x;
    const moved = moveWallLine(f, partition.id, sign * 1);
    expect(moved.walls.find((w) => w.id === partition.id)!.a.x).toBeCloseTo(3);
    const rooms = findRooms(moved.walls);
    expect(rooms).toHaveLength(2);
    expect(rooms.map((r) => Math.round(r.area)).sort()).toEqual([15, 25]);
  });

  it('keeps room finishes with their rooms', () => {
    let f = house();
    f = paintRoom(f, at(f, { x: 1, y: 1 }), 'marble');
    f = paintRoom(f, at(f, { x: 6, y: 1 }), 'carpet');
    const partition = f.walls.find((w) => w.a.x === 4 && w.b.x === 4)!;
    const sign = -wallNormal(partition).x;
    // Move it 2.5 m right, past where the right-hand room's finish was anchored.
    const moved = moveWallLine(f, partition.id, sign * -2.5);
    expect(moved.walls.find((w) => w.id === partition.id)!.a.x).toBeCloseTo(6.5);
    expect(roomFloorMaterial(moved, at(moved, { x: 1, y: 1 }))).toBe('marble');
    expect(roomFloorMaterial(moved, at(moved, { x: 7, y: 1 }))).toBe('carpet');
  });

  it('refuses to squash a wall to nothing', () => {
    const f = house();
    const partition = f.walls.find((w) => w.a.x === 4 && w.b.x === 4)!;
    const sign = -wallNormal(partition).x;
    expect(moveWallLine(f, partition.id, sign * 4)).toBe(f);
  });
});
