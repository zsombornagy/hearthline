import { describe, expect, it } from 'vitest';
import { subtractAll, subtractConvex } from './clip';
import { polygonArea, rectCorners, v } from './geometry';
import { createFloor } from './project';
import { findRooms, keepFloors, layRoom, outerWalls, paintRoom, roomAt, roomFloorLayout, roomFloorMaterial, roomFloorTint } from './rooms';
import { sampleProject } from './sample';
import { quarterTurn, snapStair, stairProblem, STAIR_RUN } from './stairs';
import type { Floor, Stair } from './types';
import { walk } from './walk';
import { addWall } from './walls';

const proto = { thickness: 0.2, matA: 'a', matB: 'b' };
const rect = (f: Floor, x0: number, y0: number, x1: number, y1: number) => {
  const c = [v(x0, y0), v(x1, y0), v(x1, y1), v(x0, y1)];
  return c.reduce((acc, p, i) => addWall(acc, p, c[(i + 1) % 4], proto), f);
};
const house = () => rect(createFloor(0), 0, 0, 8, 7);
const upstairs = (f: Floor) => ({ ...createFloor(1), walls: outerWalls(f) });
const stair = (x: number, y: number, rot = 0): Stair => ({ id: 's', x, y, rot, width: 1, material: 'oak' });
const area = (pieces: { x: number; y: number }[][]) => pieces.reduce((s, p) => s + Math.abs(polygonArea(p)), 0);

describe('cutting floors', () => {
  const square = rectCorners(v(0, 0), 4, 4, 0);
  it('removes a hole inside the polygon', () => expect(area(subtractConvex(square, rectCorners(v(0, 0), 1, 2, 0.3)))).toBeCloseTo(14));
  it('removes only the overlap when the hole crosses the edge', () => expect(area(subtractConvex(square, rectCorners(v(2, 0), 2, 2, 0)))).toBeCloseTo(14));
  it('leaves the polygon whole when nothing overlaps', () => expect(subtractConvex(square, rectCorners(v(9, 9), 1, 1, 0))).toEqual([square]));
  it('removes several cutters', () => expect(area(subtractAll([square], [rectCorners(v(-1, 0), 1, 1, 0), rectCorners(v(1, 0), 1, 1, 0)]))).toBeCloseTo(14));
});

describe('floor finishes', () => {
  it('keeps the finish on both halves when a room is divided', () => {
    const f = house();
    const painted = paintRoom(f, findRooms(f.walls)[0], 'marble');
    const split = keepFloors(painted, addWall(painted, v(4, 0), v(4, 7), proto));
    expect(findRooms(split.walls).map((r) => roomFloorMaterial(split, r))).toEqual(['marble', 'marble']);
  });
  it('paints a room inside a room separately', () => {
    const f = rect(house(), 2, 2, 4, 4);
    const rooms = findRooms(f.walls);
    const outer = rooms.find((r) => r.holes.length)!;
    const inner = rooms.find((r) => r !== outer)!;
    expect(roomAt(rooms, outer.inner)).toBe(outer);
    const painted = paintRoom(paintRoom(f, inner, 'marble'), outer, 'walnut');
    expect(roomFloorMaterial(painted, inner)).toBe('marble');
    expect(roomFloorMaterial(painted, outer)).toBe('walnut');
  });
  it('keeps a floor layout through painting and dividing, and tidies it', () => {
    const f = house();
    const room = findRooms(f.walls)[0];
    const laid = layRoom(paintRoom(f, room, 'oak', '#c56a3d'), room, { size: 2.004, turn: 450, shift: [1.25, 0] });
    expect(roomFloorLayout(laid, room)).toEqual({ size: 2, turn: 90, shift: [0.25, 0] });
    const repainted = paintRoom(laid, room, 'marble');
    expect(roomFloorLayout(repainted, room)).toEqual({ size: 2, turn: 90, shift: [0.25, 0] });
    expect(roomFloorTint(repainted, room)).toBe('#c56a3d');
    const split = keepFloors(repainted, addWall(repainted, v(4, 0), v(4, 7), proto));
    expect(findRooms(split.walls).map((r) => roomFloorLayout(split, r)?.turn)).toEqual([90, 90]);
  });
  it('puts a floor layout back as it comes', () => {
    const f = house();
    const room = findRooms(f.walls)[0];
    const reset = layRoom(layRoom(f, room, { size: 2 }), room, undefined);
    expect(roomFloorLayout(reset, room)).toBeUndefined();
    expect(reset.roomStyles.at(-1)).not.toHaveProperty('layout');
  });
});

describe('stairs', () => {
  it('copies only the outer walls to a new storey', () => {
    const f = addWall(house(), v(4, 0), v(4, 7), proto);
    expect(findRooms(upstairs(f).walls)).toHaveLength(1);
  });
  it('accepts a stair with clear landings', () => expect(stairProblem(house(), upstairs(house()), stair(2, 3.5))).toBeNull());
  it('rejects walls through the stairs and blocked landings', () => {
    const f = house();
    expect(stairProblem(f, upstairs(f), stair(0, 3.5))).toMatch(/wall runs through/);
    expect(stairProblem(f, upstairs(f), stair(2, STAIR_RUN / 2 + 0.2))).toMatch(/bottom/);
    expect(stairProblem(f, upstairs(f), stair(2, 7 - STAIR_RUN / 2 - 0.2))).toMatch(/top/);
    expect(stairProblem(f, upstairs(f), stair(20, 3))).toMatch(/inside the house/);
  });
  it('snaps flush against a wall', () => expect(snapStair(house(), stair(0.8, 3.5)).x).toBeCloseTo(0.605));
  it('turns in quarter steps', () => expect(quarterTurn(0, -1)).toBeCloseTo(-Math.PI / 2));
  it('accepts the staircase in the sample house', () => {
    const p = sampleProject();
    expect(stairProblem(p.floors[0], p.floors[1], p.floors[0].stairs[0])).toBeNull();
  });
  it('lets a walker climb a newly built stair and step off upstairs', () => {
    const lower = { ...house(), stairs: [stair(0.605, 3.5)] };
    const project = { ...sampleProject(), floors: [lower, upstairs(lower)] };
    let w = walk(project, { x: 0.6, y: 0.8, floor: 0 }, v(0, 5.6), () => undefined);
    expect(w.floor).toBe(1);
    expect(w.stair).toBeUndefined();
    w = walk(project, w, v(2, 0), () => undefined);
    expect(w.x).toBeGreaterThan(2);
  });
});
