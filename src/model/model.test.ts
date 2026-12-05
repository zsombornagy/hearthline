import { describe, expect, it } from 'vitest';
import { pointInPolygon } from './geometry';
import { createFloor, createProject, parseProject } from './project';
import { findRooms, paintRoom, roomFloorMaterial } from './rooms';
import { roofForFloor, roofShape } from './roof';
import { stairHeightAt, STAIR_RUN } from './stairs';
import { applyBrush, createTerrain, terrainHeight } from './terrain';
import { STOREY, type Floor, type Opening } from './types';
import { addWall, fitOpening, wallCorners, wallLength, wallPieces } from './walls';

const proto = { thickness: 0.2, matA: 'a', matB: 'b' };
const path = (f: Floor, ...pts: [number, number][]) =>
  pts.slice(1).reduce((acc, p, i) => addWall(acc, { x: pts[i][0], y: pts[i][1] }, { x: p[0], y: p[1] }, proto), f);
const box = () => path(createFloor(0), [0, 0], [4, 0], [4, 3], [0, 3], [0, 0]);
const door = (wallId: string, offset: number): Opening => ({ id: 'o', wallId, kind: 'door', style: 'panel', offset, width: 0.9, height: 2.1, sill: 0, flip: false });

describe('walls and rooms', () => {
  it('detects a rectangular room', () => {
    const rooms = findRooms(box().walls);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(12);
    expect(pointInPolygon(rooms[0].inner, rooms[0].polygon)).toBe(true);
  });

  it('splits walls at T junctions into two rooms', () => {
    const f = path(box(), [1.5, 0], [1.5, 3]);
    expect(f.walls).toHaveLength(7);
    expect(findRooms(f.walls).map((r) => r.area).sort((a, b) => a - b)).toEqual([4.5, 7.5]);
  });

  it('splits crossing walls into four rooms', () => {
    const f = path(path(box(), [2, 0], [2, 3]), [0, 1.5], [4, 1.5]);
    expect(findRooms(f.walls)).toHaveLength(4);
  });

  it('does not duplicate overlapping walls', () => {
    const f = path(box(), [1, 0], [3, 0]);
    expect(f.walls.reduce((s, w) => s + wallLength(w), 0)).toBeCloseTo(14);
  });

  it('ignores dead-end walls', () => {
    expect(findRooms(path(box(), [4, 3], [6, 5]).walls)).toHaveLength(1);
  });

  it('keeps an opening on the right piece after a split', () => {
    let f = box();
    f = { ...f, openings: [door(f.walls[0].id, 3)] };
    f = path(f, [1.5, 0], [1.5, 3]);
    const host = f.walls.find((w) => w.id === f.openings[0].wallId)!;
    expect(host.a.x + f.openings[0].offset).toBeCloseTo(3);
  });

  it('mitres a right-angle corner', () => {
    const f = box();
    const c = wallCorners(f.walls, f.walls[0]);
    expect(c.aL.x).toBeCloseTo(0.1);
    expect(c.aL.y).toBeCloseTo(0.1);
    expect(c.aR.x).toBeCloseTo(-0.1);
    expect(c.aR.y).toBeCloseTo(-0.1);
    expect(c.bL.x).toBeCloseTo(3.9);
    expect(c.bR.x).toBeCloseTo(4.1);
  });

  it('cuts openings out of wall pieces', () => {
    const pieces = wallPieces(4, [{ ...door('w', 2), kind: 'window', sill: 0.9, height: 1.2 }]);
    expect(pieces).toHaveLength(4);
    const solid = pieces.reduce((s, p) => s + (p.to - p.from) * (p.top - p.bottom), 0);
    expect(solid).toBeCloseTo(4 * 2.8 - 0.9 * 1.2);
  });

  it('refuses openings that overlap or do not fit', () => {
    let f = box();
    const w = f.walls[0];
    expect(fitOpening(f, w, 2, 5)).toBeNull();
    f = { ...f, openings: [door(w.id, 2)] };
    const x = fitOpening(f, w, 2.7, 0.9)!;
    expect(x).toBeGreaterThanOrEqual(2.95 - 1e-6);
  });

  it('remembers room floor materials', () => {
    const f = box();
    const room = findRooms(f.walls)[0];
    expect(roomFloorMaterial(paintRoom(f, room, 'marble'), room)).toBe('marble');
  });
});

describe('stairs, terrain, roof, files', () => {
  it('climbs a full storey', () => {
    const s = { id: 's', x: 0, y: 0, rot: 0, width: 1, material: 'oak' };
    expect(stairHeightAt(s, { x: 0, y: STAIR_RUN / 2 })).toBeCloseTo(STOREY);
    expect(stairHeightAt(s, { x: 2, y: 0 })).toBeNull();
  });

  it('raises terrain under the brush only', () => {
    const t = applyBrush(createTerrain(20, 41), { x: 0, y: 0 }, 2, 'raise', 0.5);
    expect(terrainHeight(t, { x: 0, y: 0 })).toBeCloseTo(0.5);
    expect(terrainHeight(t, { x: 5, y: 5 })).toBe(0);
  });

  it('orients a roof ridge along the longer side', () => {
    const f = path(createFloor(0), [0, 0], [3, 0], [3, 8], [0, 8], [0, 0]);
    const roof = roofForFloor(f, 0)!;
    expect(roof.width).toBeGreaterThan(roof.depth);
    expect(roofShape(roof).planes).toHaveLength(2);
    expect(roofShape({ ...roof, type: 'hip' }).planes).toHaveLength(4);
  });

  it('round-trips a project and rejects junk', () => {
    const p = createProject();
    p.floors[0] = box();
    expect(parseProject(JSON.stringify(p)).floors[0].walls).toHaveLength(4);
    expect(() => parseProject('{')).toThrow(/JSON/);
    expect(() => parseProject('{"version":1,"floors":[]}')).toThrow(/floors/);
  });
});
