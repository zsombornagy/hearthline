import { describe, expect, it } from 'vitest';
import { addRectangleRoom, drawWall, INNER_WALL, OUTER_WALL, paintWallFace } from './edits';
import { v } from './geometry';
import { groundLevelUnder, levelledTerrain, supportHeight } from './ground';
import { updateById, withoutId } from './lists';
import { facing, placeItem, type Footprint } from './placement';
import { createFloor, createProject, parseProject } from './project';
import { findRooms, roomAt, roomById, roomId } from './rooms';
import { addStorey, floorAbove, removeTopStorey, setFloor } from './storeys';
import { applyBrush, createTerrain } from './terrain';
import { BASE, floorElevation, MAX_FLOORS, type Floor, type Project } from './types';
import { hostWall, wallSideAt } from './walls';
import { makeRoof } from './roof';
import { sampleProject } from './sample';

const box = (w = 4, d = 3) => addRectangleRoom(createFloor(0), v(0, 0), v(w, d));

describe('drawing rooms and walls', () => {
  it('draws a rectangle as four outer walls enclosing one room', () => {
    const f = box();
    expect(f.walls).toHaveLength(4);
    expect(f.walls.every((w) => w.thickness === OUTER_WALL.thickness)).toBe(true);
    expect(findRooms(f.walls)).toHaveLength(1);
    expect(findRooms(f.walls)[0].area).toBeCloseTo(12);
  });

  it('ignores rectangles too small to be a room, drawn either way round', () => {
    expect(addRectangleRoom(createFloor(0), v(0, 0), v(0.5, 3)).walls).toEqual([]);
    expect(findRooms(addRectangleRoom(createFloor(0), v(4, 3), v(0, 0)).walls)[0].area).toBeCloseTo(12);
  });

  it('makes walls drawn inside a room thin partitions that split it', () => {
    const f = drawWall(box(), v(2, 0), v(2, 3));
    const partition = f.walls.find((w) => w.a.x === 2 && w.b.x === 2)!;
    expect(partition.thickness).toBe(INNER_WALL.thickness);
    expect(findRooms(f.walls)).toHaveLength(2);
  });

  it('makes a room drawn inside another of partitions too', () => {
    const f = addRectangleRoom(box(8, 8), v(1, 1), v(3, 3));
    expect(f.walls.filter((w) => w.thickness === INNER_WALL.thickness)).toHaveLength(4);
  });
});

describe('painting walls', () => {
  const split = drawWall(box(), v(2, 0), v(2, 3));
  const left = findRooms(split.walls).find((r) => r.inner.x < 2)!;
  const south = split.walls.find((w) => w.a.y === 0 && w.b.y === 0 && Math.max(w.a.x, w.b.x) <= 2)!;
  const inside = wallSideAt(south, left.inner);

  it('tells which face a point is in front of', () => {
    expect(wallSideAt(south, v(1, 1))).toBe(-wallSideAt(south, v(1, -1)));
  });

  it('paints one face of one wall', () => {
    const f = paintWallFace(split, south.id, inside, 'brick');
    const changed = f.walls.filter((w, i) => w !== split.walls[i]);
    expect(changed).toHaveLength(1);
    expect(changed[0][inside > 0 ? 'matA' : 'matB']).toBe('brick');
  });

  it('paints every face of the room with wholeRoom, and nothing in the next room', () => {
    const f = paintWallFace(split, south.id, inside, 'brick', true);
    const faces = f.walls.flatMap((w) => [w.matA, w.matB]).filter((m) => m === 'brick');
    expect(faces).toHaveLength(4);
    const right = findRooms(f.walls).find((r) => r.inner.x > 2)!;
    const east = f.walls.find((w) => w.a.x === 4 && w.b.x === 4)!;
    expect(east[wallSideAt(east, right.inner) > 0 ? 'matA' : 'matB']).not.toBe('brick');
  });

  it('finds the wall an opening sits in', () => {
    const f: Floor = { ...split, openings: [{ id: 'o1', wallId: south.id, kind: 'door', style: 'interior', offset: 1, width: 0.9, height: 2, sill: 0, flip: false }] };
    expect(hostWall(f, 'o1')).toBe(south);
    expect(hostWall(f, south.id)).toBe(south);
    expect(hostWall(f, 'nothing')).toBeUndefined();
  });
});

describe('rooms by id', () => {
  it('finds a room again by its id', () => {
    const rooms = findRooms(drawWall(box(), v(2, 0), v(2, 3)).walls);
    for (const r of rooms) expect(roomById(rooms, roomId(r))).toBe(r);
    expect(roomById(rooms, 'x')).toBeUndefined();
  });
});

describe('storeys', () => {
  const house = (): Project => ({ ...createProject(), floors: [box()], roofs: [makeRoof(0, v(2, 1.5), 4.4, 3.4)] });

  it('starts a new storey with the outer walls below and lifts the roof onto it', () => {
    const p = addStorey(house());
    expect(p.floors).toHaveLength(2);
    expect(p.floors[1].walls).toHaveLength(4);
    expect(p.floors[1].walls[0].id).not.toBe(p.floors[0].walls[0].id);
    expect(p.roofs[0].floorIndex).toBe(1);
  });

  it('leaves inner walls out of the new storey', () => {
    const p = addStorey({ ...house(), floors: [drawWall(box(), v(2, 0), v(2, 3))] });
    // The outer walls come up in the pieces the partition split them into.
    expect(p.floors[1].walls).toHaveLength(6);
    expect(p.floors[1].walls.some((w) => w.a.x === 2 && w.b.x === 2)).toBe(false);
  });

  it('stops at the highest storey', () => {
    let p = house();
    for (let i = 0; i < 6; i++) p = addStorey(p);
    expect(p.floors).toHaveLength(MAX_FLOORS);
  });

  it('removes the top storey, the stairs up to it, and lowers the roof', () => {
    let p = addStorey(house());
    p = setFloor(p, 0, { ...p.floors[0], stairs: [{ id: 's', x: 1, y: 1, rot: 0, width: 1, material: 'oak' }] });
    const q = removeTopStorey(p);
    expect(q.floors).toHaveLength(1);
    expect(q.floors[0].stairs).toEqual([]);
    expect(q.roofs[0].floorIndex).toBe(0);
    expect(removeTopStorey(q)).toBe(q);
  });

  it('describes the floor above before it exists', () => {
    const p = house();
    expect(floorAbove(p, 0).walls).toHaveLength(4);
    expect(setFloor(p, 1, floorAbove(p, 0)).floors).toHaveLength(2);
  });
});

describe('lists', () => {
  const list = [{ id: 'a', n: 1 }, { id: 'b', n: 2 }];
  it('updates one entry by patch or function, leaving the rest as they were', () => {
    const patched = updateById(list, 'b', { n: 5 });
    expect(patched).toEqual([{ id: 'a', n: 1 }, { id: 'b', n: 5 }]);
    expect(patched[0]).toBe(list[0]);
    expect(updateById(list, 'a', (x) => ({ ...x, n: x.n * 10 }))[0].n).toBe(10);
    expect(withoutId(list, 'a')).toEqual([{ id: 'b', n: 2 }]);
  });
});

describe('placing furniture', () => {
  const floor = box();
  const sofa: Footprint = { size: [2, 0.9, 0.9], mount: 'floor' };
  const cup: Footprint = { size: [0.1, 0.1, 0.1], mount: 'surface' };
  const table: Footprint = { size: [1.2, 0.75, 0.8], mount: 'floor', surface: 0.75 };
  const painting: Footprint = { size: [0.8, 0.6, 0.04], mount: 'wall', height: 1.4 };
  const lamp: Footprint = { size: [0.4, 0.3, 0.4], mount: 'ceiling' };
  const lookup = (id: string) => ({ table }[id]);
  const opts = { ceiling: 2.8 };

  it('snaps to a 5 cm grid, or 1 cm when free', () => {
    const p = placeItem(floor, { ...cup, mount: 'floor' }, lookup, v(1.52, 1.53), 0, opts)!;
    expect([p.x, p.y]).toEqual([1.5, 1.55]);
    expect(placeItem(floor, { ...cup, mount: 'floor' }, lookup, v(1.523, 1.531), 0, { ...opts, free: true })!.x).toBeCloseTo(1.52);
  });

  it('backs large pieces onto a nearby wall, facing into the room', () => {
    const p = placeItem(floor, sofa, lookup, v(2, 0.5), 1, opts)!;
    expect(p.y).toBeCloseTo(0.1 + 0.45 + 0.005);
    expect(p.rot).toBeCloseTo(facing(v(0, 1)));
  });

  it('hangs wall items on the face of the nearest wall, or nowhere', () => {
    const p = placeItem(floor, painting, lookup, v(2, 0.3), 0, opts)!;
    expect(p.y).toBeCloseTo(0.1 + 0.02 + 0.002);
    expect(p.elevation).toBe(1.4);
    expect(placeItem(floor, painting, lookup, v(2, 1.5), 0, opts)).toBeNull();
  });

  it('stands small things on tables and hangs lights from the ceiling', () => {
    const withTable: Floor = { ...floor, items: [{ id: 't', catalogId: 'table', x: 2, y: 1.5, rot: 0, elevation: 0, variant: 0 }] };
    expect(placeItem(withTable, cup, lookup, v(2.1, 1.5), 0, opts)!.elevation).toBeCloseTo(0.75);
    expect(placeItem(withTable, cup, lookup, v(3.5, 1.5), 0, opts)!.elevation).toBe(0);
    expect(placeItem(withTable, cup, lookup, v(2.1, 1.5), 0, { ...opts, ignoreId: 't' })!.elevation).toBe(0);
    expect(placeItem(floor, lamp, lookup, v(2, 1.5), 0, opts)!.elevation).toBeCloseTo(2.5);
  });
});

describe('ground', () => {
  const hilly = () => {
    const t = createTerrain(20, 21);
    return { ...t, heights: t.heights.map(() => 1) };
  };

  it('levels the ground under and right around the house', () => {
    const t = levelledTerrain(hilly(), box());
    const at = (x: number, y: number) => t.heights[(y + 10) * 21 + (x + 10)];
    expect(at(2, 1)).toBe(0);
    expect(at(-9, -9)).toBe(1);
  });

  it('slopes the ground back to its own height past the pad', () => {
    const t = levelledTerrain(createTerrain(20, 21), box(), -1);
    // A house dug 1 m in: the garden far away is 1 m above it, the pad level with it.
    const at = (x: number, y: number) => t.heights[(y + 10) * 21 + (x + 10)];
    expect(at(2, 1)).toBe(0);
    expect(at(-9, -9)).toBe(1);
    const between = at(-2, 1);
    expect(between).toBeGreaterThan(0);
    expect(between).toBeLessThan(1);
  });

  it('measures heights from the house level, levelled or not', () => {
    const lifted = levelledTerrain(createTerrain(20, 21), box(), 0.5, false);
    expect(lifted.heights.every((h) => h === -0.5)).toBe(true);
    const buried = levelledTerrain(hilly(), box(), 0, false);
    expect(buried.heights.every((h) => h === 1)).toBe(true);
  });

  it('finds the level at which the house sits on the ground', () => {
    expect(groundLevelUnder(hilly(), box())).toBe(1);
    expect(groundLevelUnder(hilly(), createFloor(0))).toBe(0);
  });

  it('flattens the garden towards the house level', () => {
    const t = applyBrush(createTerrain(20, 21), v(5, 5), 2, 'flatten', 0, 0, 2);
    expect(t.heights[15 * 21 + 15]).toBe(1);
  });

  it('leaves the ground alone with no walls', () => {
    const t = hilly();
    expect(levelledTerrain(t, createFloor(0))).toBe(t);
  });

  it('stands things on the terrain outdoors and on the floor indoors', () => {
    const p = { ...createProject(), floors: [box()] };
    const rooms = findRooms(p.floors[0].walls);
    expect(supportHeight(p, 0, v(-5, -5), rooms, hilly())).toBeCloseTo(1);
    expect(supportHeight(p, 0, v(2, 1.5), rooms, hilly())).toBe(floorElevation(0));
    expect(supportHeight(p, 3, v(2, 1.5), rooms, hilly())).toBe(BASE);
    expect(roomAt(rooms, v(2, 1.5))).toBeDefined();
  });
});

describe('house files', () => {
  const json = (change: (p: any) => void) => {
    const p: any = structuredClone({ ...createProject(), floors: [box()] });
    change(p);
    return JSON.stringify(p);
  };

  it('reads a house back as it was saved', () => {
    const p = { ...createProject('Barn'), floors: [box()] };
    expect(parseProject(JSON.stringify(p))).toEqual(p);
  });

  it('reads wall and floor layouts back', () => {
    const p = { ...createProject('Barn'), floors: [box()] };
    p.floors[0].walls[0] = { ...p.floors[0].walls[0], layoutA: { size: 2, turn: 90 }, layoutB: { repeat: 'mirror' } };
    p.floors[0].roomStyles = [{ at: { x: 1, y: 1 }, floor: 'oak', layout: { shift: [0.5, 0] } }];
    expect(parseProject(JSON.stringify(p))).toEqual(p);
  });

  it('reads the sample house and every catalogue piece in it', () => {
    const saved = JSON.stringify(sampleProject());
    expect(JSON.stringify(parseProject(saved))).toBe(saved);
  });

  it('fills in a missing name and time of day', () => {
    const p = parseProject(json((p) => {
      delete p.name;
      delete p.timeOfDay;
    }));
    expect(p.name).toBe('My house');
    expect(p.timeOfDay).toBe(14);
  });

  it.each([
    ['not JSON', () => '{', /not valid JSON/],
    ['no floors', () => json((p) => (p.floors = [])), /no floors/],
    ['a broken wall', () => json((p) => (p.floors[0].walls[0].thickness = 0)), /broken wall/],
    ['a floor without items', () => json((p) => delete p.floors[0].items), /missing items/],
    ['a broken roof', () => json((p) => (p.roofs = [{ x: 0 }])), /broken roof/],
    ['short terrain data', () => json((p) => p.terrain.heights.pop()), /broken terrain heights/],
    ['an unknown ground surface', () => json((p) => (p.terrain.paint[0] = 9)), /broken terrain surface/],
    ['a door of an unknown kind', () => json((p) => (p.floors[0].openings = [{ id: 'o', wallId: 'w', kind: 'hatch', style: 'interior', offset: 1, width: 1, height: 2, sill: 0 }])), /broken opening \(kind\)/],
    ['furniture without an id', () => json((p) => (p.floors[0].items = [{ catalogId: 'sofa', x: 0, y: 0, rot: 0, elevation: 0, variant: 0 }])), /broken item \(id\)/],
    ['a roof of an unknown type', () => json((p) => (p.roofs = [{ ...makeRoof(0, { x: 0, y: 0 }, 4, 4), id: 'r', type: 'dome' }])), /broken roof \(type\)/],
    ['a wall as a list', () => json((p) => (p.floors[0].walls = [[]])), /broken wall/],
    ['a newer version', () => json((p) => (p.version = 99)), /newer version/],
    ['a wall face laid out wrong', () => json((p) => (p.floors[0].walls[0].layoutA = { repeat: 'spiral' })), /broken wall/],
    ['a floor laid out wrong', () => json((p) => (p.floors[0].roomStyles = [{ at: { x: 0, y: 0 }, floor: 'oak', layout: { shift: 3 } }])), /broken roomStyle/],
    ['an unknown stair shape', () => json((p) => (p.floors[0].stairs = [{ x: 0, y: 0, rot: 0, width: 1, shape: 'zigzag' }])), /broken stair/],
  ])('refuses %s', (_, make, message) => {
    expect(() => parseProject(make())).toThrow(message);
  });
});
