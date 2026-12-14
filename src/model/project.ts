import { uid } from './id';
import { migrateProject, PROJECT_VERSION } from './migrate';
import { createTerrain, GROUND_COVERS } from './terrain';
import type { Floor, Project } from './types';

export const floorName = (i: number) => (i === 0 ? 'Ground floor' : `Floor ${i}`);

export function createFloor(index: number): Floor {
  return { id: uid('f'), name: floorName(index), walls: [], openings: [], items: [], stairs: [], roomStyles: [] };
}

export function createProject(name = 'My house'): Project {
  return { version: PROJECT_VERSION, name, floors: [createFloor(0)], roofs: [], terrain: createTerrain(), timeOfDay: 14, houseLevel: 0, levelGround: true };
}

// Checking saved houses. Fields a house has always had are required; a
// field added later is optional or filled in. Something malformed is refused
// rather than repaired, so a broken file never replaces a good house.
type Check = (x: unknown) => boolean;
type Data = Record<string, unknown>;
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const isStr = (s: unknown): s is string => typeof s === 'string';
const isBool = (b: unknown): b is boolean => typeof b === 'boolean';
const isObj = (o: unknown): o is Data => !!o && typeof o === 'object' && !Array.isArray(o);
const isPt = (p: unknown) => isObj(p) && isNum(p.x) && isNum(p.y);
const oneOf = (...values: unknown[]): Check => (x) => values.includes(x);
const between = (lo: number, hi: number): Check => (x) => isNum(x) && x > lo && x < hi;
const isSize = (x: unknown) => Array.isArray(x) && x.length === 2 && x.every((n) => isNum(n) && n > 0 && n < 200);
/** Absent is fine too. */
const optional = (check: Check): Check => (x) => x === undefined || check(x);

/** Changed furniture parts, by part id. */
const isLayout = (l: unknown) =>
  isObj(l) && optional(between(0, 100))(l.size) && optional(isNum)(l.turn) && optional((s) => Array.isArray(s) && s.length === 2 && s.every(isNum))(l.shift) && optional(oneOf('repeat', 'mirror', 'once'))(l.repeat);
const isParts = (x: unknown) =>
  isObj(x) && Object.values(x).every((p) => isObj(p) && optional(isStr)(p.color) && optional(isStr)(p.finish) && optional(isLayout)(p.layout));

/** Field checks for each kind of record in a house. */
const SHAPES = {
  wall: { id: isStr, a: isPt, b: isPt, thickness: between(0, 5), matA: isStr, matB: isStr, tintA: optional(isStr), tintB: optional(isStr), layoutA: optional(isLayout), layoutB: optional(isLayout) },
  opening: {
    id: isStr, wallId: isStr, kind: oneOf('door', 'window'), style: isStr, offset: isNum, width: between(0, 20), height: between(0, 10), sill: isNum,
    flip: optional(isBool), frameColor: optional(isStr), leafColor: optional(isStr),
  },
  item: { id: isStr, catalogId: isStr, x: isNum, y: isNum, rot: isNum, elevation: isNum, variant: isNum, color: optional(isStr), size: optional(isSize), parts: optional(isParts) },
  stair: {
    id: isStr, x: isNum, y: isNum, rot: isNum, width: between(0, 5), material: isStr, shape: optional(oneOf('straight', 'l', 'u', 'spiral')),
    mirror: optional(isBool), treads: optional(oneOf('closed', 'open')), guard: optional(oneOf('posts', 'glass', 'solid', 'spindles', 'cable')),
    rails: optional(isObj), railColor: optional(isStr),
  },
  roomStyle: { at: isPt, floor: isStr, tint: optional(isStr), layout: optional(isLayout) },
  roof: {
    id: isStr, floorIndex: (x: unknown) => Number.isInteger(x), x: isNum, y: isNum, width: between(0, 200), depth: between(0, 200), rot: isNum,
    type: oneOf('gable', 'hip', 'flat', 'shed'), pitch: isNum, overhang: isNum, material: isStr, gableMaterial: isStr,
  },
} satisfies Record<string, Record<string, Check>>;

/** Parse, upgrade and validate a saved project. Throws with a readable message. */
export function parseProject(json: string): Project {
  let data: any;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  return checkProject(data);
}

/** Upgrade and validate already parsed project data. Throws with a readable message. */
export function checkProject(raw: unknown): Project {
  const fail = (what: string): never => {
    throw new Error(`Not a valid house file: ${what}.`);
  };
  /** Every entry of `list` is a record of this shape. */
  const records = (list: unknown, shape: keyof typeof SHAPES, where = 'floor'): void => {
    if (!Array.isArray(list)) fail(`${where} is missing ${shape}s`);
    const fields = Object.entries(SHAPES[shape]) as [string, Check][];
    for (const r of list as unknown[]) {
      if (!isObj(r)) fail(`broken ${shape}`);
      for (const [key, ok] of fields) if (!ok((r as Data)[key])) fail(`broken ${shape} (${key})`);
    }
  };

  if (!isObj(raw)) fail('not a house');
  const data = migrateProject(raw as Data);
  if (!Array.isArray(data.floors) || !data.floors.length) fail('no floors');
  for (const f of data.floors as unknown[]) {
    if (!isObj(f)) fail('broken floor');
    const floor = f as Data;
    records(floor.walls, 'wall');
    records(floor.openings, 'opening');
    records(floor.items, 'item');
    records(floor.stairs, 'stair');
    records(floor.roomStyles, 'roomStyle');
    if (!isStr(floor.id)) fail('broken floor (id)');
    if (!isStr(floor.name)) floor.name = floorName((data.floors as unknown[]).indexOf(f));
  }
  records(data.roofs, 'roof', 'house');
  const t = data.terrain;
  if (!isObj(t) || !isNum(t.size) || t.size <= 0 || !Number.isInteger(t.res) || (t.res as number) < 2 || (t.res as number) > 513) fail('broken terrain');
  const terrain = t as Data & { res: number };
  const cells = terrain.res * terrain.res;
  if (!Array.isArray(terrain.heights) || terrain.heights.length !== cells || !terrain.heights.every(isNum)) fail('broken terrain heights');
  if (!Array.isArray(terrain.paint) || terrain.paint.length !== cells || !terrain.paint.every((c) => Number.isInteger(c) && c >= 0 && c < GROUND_COVERS.length)) fail('broken terrain surface');
  if (!isNum(data.timeOfDay)) data.timeOfDay = 14;
  if (!isNum(data.houseLevel)) fail('broken house level');
  if (!isBool(data.levelGround)) fail('broken ground levelling');
  if (!optional(isStr)(data.surroundings)) fail('broken surroundings');
  if (!isStr(data.name)) data.name = 'My house';
  return data as unknown as Project;
}
