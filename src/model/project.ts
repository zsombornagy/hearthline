import { uid } from './id';
import { migrateProject, PROJECT_VERSION } from './migrate';
import { createTerrain } from './terrain';
import type { Floor, Project } from './types';

export const floorName = (i: number) => (i === 0 ? 'Ground floor' : `Floor ${i}`);

export function createFloor(index: number): Floor {
  return { id: uid('f'), name: floorName(index), walls: [], openings: [], items: [], stairs: [], roomStyles: [] };
}

export function createProject(name = 'My house'): Project {
  return { version: PROJECT_VERSION, name, floors: [createFloor(0)], roofs: [], terrain: createTerrain(), timeOfDay: 14, houseLevel: 0, levelGround: true };
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const isPt = (p: any) => !!p && isNum(p.x) && isNum(p.y);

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
export function checkProject(data: any): Project {
  const fail = (what: string): never => {
    throw new Error(`Not a valid house file: ${what}.`);
  };
  if (!data || typeof data !== 'object') fail('not a house');
  data = migrateProject(data);
  if (!Array.isArray(data.floors) || !data.floors.length) fail('no floors');
  for (const f of data.floors) {
    for (const k of ['walls', 'openings', 'items', 'stairs', 'roomStyles']) if (!Array.isArray(f?.[k])) fail(`floor is missing ${k}`);
    if (!f.walls.every((w: any) => isPt(w.a) && isPt(w.b) && isNum(w.thickness) && w.thickness > 0)) fail('broken wall');
    if (!f.openings.every((o: any) => isNum(o.offset) && isNum(o.width) && isNum(o.height) && isNum(o.sill))) fail('broken opening');
    if (!f.items.every((i: any) => isPt(i) && isNum(i.rot) && typeof i.catalogId === 'string')) fail('broken item');
    if (!f.stairs.every((s: any) => isPt(s) && isNum(s.rot) && isNum(s.width) && s.width > 0 && s.width < 5 && [undefined, 'straight', 'l', 'u', 'spiral'].includes(s.shape))) fail('broken stair');
    if (!f.roomStyles.every((s: any) => isPt(s.at) && typeof s.floor === 'string')) fail('broken room style');
  }
  if (!Array.isArray(data.roofs) || !data.roofs.every((r: any) => isPt(r) && isNum(r.width) && isNum(r.depth) && isNum(r.pitch))) fail('broken roof');
  const t = data.terrain;
  if (!t || !isNum(t.size) || !Number.isInteger(t.res) || t.res < 2 || t.res > 513) fail('broken terrain');
  if (t.heights?.length !== t.res * t.res || t.paint?.length !== t.res * t.res || !t.heights.every(isNum)) fail('broken terrain data');
  if (!isNum(data.timeOfDay)) data.timeOfDay = 14;
  if (!isNum(data.houseLevel)) fail('broken house level');
  if (typeof data.levelGround !== 'boolean') fail('broken ground levelling');
  if (typeof data.name !== 'string') data.name = 'My house';
  return data as Project;
}
