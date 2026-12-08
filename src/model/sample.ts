import { itemDef } from '../catalog/catalog';
import { openingStyle } from './openings';
import { facing } from './placement';
import { createFloor, createProject } from './project';
import { findRooms, paintRoom, roomAt } from './rooms';
import { makeRoof } from './roof';
import { applyBrush } from './terrain';
import { WALL_HEIGHT, type Floor, type Project, type Vec2 } from './types';
import { addWall, nearestWall, wallNormal } from './walls';

type XY = [number, number];
const pt = ([x, y]: XY): Vec2 => ({ x, y });
const OUT = 'siding';
const IN = 'plasterWhite';

/** Walls given as point chains. Exterior chains must run so that side B faces out. */
function walls(floor: Floor, chain: XY[], outer: boolean): Floor {
  return chain.slice(1).reduce((f, p, i) => addWall(f, pt(chain[i]), pt(p), { thickness: outer ? 0.24 : 0.12, matA: IN, matB: outer ? OUT : IN }), floor);
}

function opening(floor: Floor, at: XY, style: string): Floor {
  const hit = nearestWall(floor.walls, pt(at), 0.3);
  if (!hit) return floor;
  const s = openingStyle(style);
  return { ...floor, openings: [...floor.openings, { id: `o${floor.openings.length}_${floor.id}`, wallId: hit.wall.id, kind: s.kind, style, offset: hit.offset, width: s.width, height: s.height, sill: s.sill, flip: false }] };
}

function item(floor: Floor, catalogId: string, [x, y]: XY, deg = 0, variant = 0, elevation?: number): Floor {
  const def = itemDef(catalogId)!;
  const e = elevation ?? (def.mount === 'ceiling' ? WALL_HEIGHT - def.size[1] : def.mount === 'wall' ? (def.height ?? 1.2) : 0);
  return { ...floor, items: [...floor.items, { id: `i${floor.items.length}_${floor.id}`, catalogId, x, y, rot: (deg * Math.PI) / 180, elevation: e, variant }] };
}

/** Wall-mounted item on the face of the wall nearest to `at`, on the side of `at`. */
function hung(floor: Floor, catalogId: string, at: XY, variant = 0): Floor {
  const hit = nearestWall(floor.walls, pt(at), 0.8)!;
  const n = wallNormal(hit.wall);
  const nx = n.x * hit.side;
  const ny = n.y * hit.side;
  const off = hit.wall.thickness / 2 + itemDef(catalogId)!.size[2] / 2 + 0.002;
  return item(floor, catalogId, [hit.point.x + nx * off, hit.point.y + ny * off], (facing({ x: nx, y: ny }) * 180) / Math.PI, variant);
}

function floorFinish(floor: Floor, at: XY, material: string): Floor {
  const room = roomAt(findRooms(floor.walls), pt(at));
  return room ? paintRoom(floor, room, material) : floor;
}

/** Repaint the wall faces that look into the room containing `at`. */
function roomPaint(floor: Floor, at: XY, material: string): Floor {
  const room = roomAt(findRooms(floor.walls), pt(at));
  if (!room) return floor;
  return {
    ...floor,
    walls: floor.walls.map((w) => {
      const n = wallNormal(w);
      const m = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
      const probe = (s: number) => roomAt([room], { x: m.x + n.x * s, y: m.y + n.y * s });
      return probe(0.2) ? { ...w, matA: material } : probe(-0.2) ? { ...w, matB: material } : w;
    }),
  };
}

export function sampleProject(): Project {
  const project = createProject('Maple Cottage');

  let g = createFloor(0);
  g = walls(g, [[-6, -4], [6, -4], [6, 4], [-6, 4], [-6, -4]], true);
  g = walls(g, [[1, -4], [1, 4]], false);
  g = walls(g, [[1, 0.5], [6, 0.5]], false);
  g = walls(g, [[3.6, 0.5], [3.6, 4]], false);
  g = floorFinish(g, [-2, 0], 'oak');
  g = floorFinish(g, [3, -2], 'tileSlate');
  g = floorFinish(g, [2, 2], 'parquet');
  g = floorFinish(g, [5, 2], 'marble');
  g = roomPaint(g, [3, -2], 'plasterSage');
  g = roomPaint(g, [5, 2], 'subway');
  for (const [at, style] of [
    [[2.3, 4], 'front'], [[2.3, 0.5], 'archway'], [[1, 2.3], 'archway'], [[3.6, 2.3], 'interior'],
    [[-3.5, 4], 'picture'], [[-0.8, 4], 'casement'], [[-3.2, -4], 'patio'], [[-6, -2], 'tall'], [[-6, 2], 'tall'],
    [[3.6, -4], 'picture'], [[6, -2], 'casement'], [[6, 2.4], 'small'],
  ] as [XY, string][]) g = opening(g, at, style);

  g = item(g, 'rug', [-3.9, 1.2], 90, 4);
  g = item(g, 'sofa', [-2.75, 1.2], 90, 0);
  g = item(g, 'coffeeTable', [-4, 1.2], 90, 0);
  g = item(g, 'vase', [-4, 1.45], 0, 1, 0.42);
  g = item(g, 'bookStack', [-4, 0.95], 20, 3, 0.42);
  g = item(g, 'fireplace', [-5.6, 0], -90, 0);
  g = item(g, 'armchair', [-4.5, 2.85], 195, 1);
  g = item(g, 'floorLamp', [-5.55, 3.55], 0, 1);
  g = item(g, 'plant', [-0.1, 3.4], 0, 0);
  g = item(g, 'diningTable', [-1.7, -2], 0, 0);
  for (const [x, y, d] of [[-2.2, -2.7, 0], [-1.2, -2.7, 0], [-2.2, -1.3, 180], [-1.2, -1.3, 180]]) g = item(g, 'diningChair', [x, y], d, 0);
  g = item(g, 'pendant', [-1.7, -2], 0, 1);
  g = item(g, 'vase', [-1.7, -2], 0, 2, 0.76);
  g = item(g, 'sideboard', [-5.2, -3.64], 0, 0);
  g = item(g, 'tableLamp', [-5.6, -3.64], 0, 0, 0.8);
  g = hung(g, 'painting', [-5.2, -3.8], 0);
  g = item(g, 'sink', [3.5, -3.56], 0, 1);
  g = item(g, 'counter', [4.4, -3.56], 0, 1);
  g = item(g, 'stove', [5.02, -3.56], 0, 0);
  g = item(g, 'counter', [2.6, -3.56], 0, 1);
  g = item(g, 'fridge', [1.7, -3.52], 0, 0);
  g = item(g, 'counterWide', [5.57, -2.65], 90, 1);
  g = item(g, 'island', [3.6, -1.7], 0, 1);
  for (const x of [3, 3.6, 4.2]) g = item(g, 'stool', [x, -0.98], 0, 1);
  g = item(g, 'pendant', [3.6, -1.7], 0, 0);
  g = item(g, 'ceilingLight', [2.3, 2.4], 0, 0);
  g = hung(g, 'mirror', [1.2, 1.3], 1);
  g = item(g, 'bathtub', [4.8, 3.4], 0, 0);
  g = item(g, 'toilet', [5.5, 1.1], 90, 0);
  g = item(g, 'vanity', [4.5, 0.82], 0, 2);
  g = hung(g, 'mirror', [4.5, 0.7], 0);
  g = item(g, 'ceilingLight', [4.8, 2.2], 0, 2);
  // Climbs from the back of the dining area along the partition, arriving in the upstairs hall.
  g = { ...g, stairs: [{ id: 's_main', x: 0.435, y: -1.14, rot: 0, width: 1, material: 'oak' }] };

  for (const [id, x, y, d, vnt] of [
    ['tree', -10, -6, 0, 0], ['tree', 10.5, 5, 40, 1], ['pine', 10, -8, 0, 0], ['pine', -11.5, 4, 0, 1], ['tree', -9, 10, 90, 0],
    ['bush', -5.4, 5, 0, 0], ['bush', -2, 5, 30, 1], ['bush', 5.4, 5, 60, 0], ['flowers', 0.2, 4.5, 0, 0], ['flowers', 4.4, 4.5, 0, 2],
    ['pathLight', 1.3, 6, 0, 0], ['pathLight', 3.3, 8, 0, 0], ['pathLight', 1.3, 10, 0, 0],
    ['patioTable', -3, -6.4, 0, 0], ['diningChair', -3.9, -6.4, -90, 2], ['diningChair', -2.1, -6.4, 90, 2], ['parasol', -3, -6.4, 0, 0],
    ['lounger', 0.2, -6.4, 190, 4], ['lounger', 1.4, -6.4, 170, 4],
  ] as [string, number, number, number, number][]) g = item(g, id, [x, y], d, vnt);
  for (let x = -12; x <= 12; x += 1.54) g = item(g, 'hedge', [x, -11], 0, 0);

  let u = createFloor(1);
  u = walls(u, [[-6, -4], [6, -4], [6, 4], [-6, 4], [-6, -4]], true);
  // A landing hall runs front to back beside the stair well; every room opens off it.
  u = walls(u, [[1, -4], [1, 4]], false);
  u = walls(u, [[-1.2, -4], [-1.2, 4]], false);
  u = walls(u, [[-6, 0], [-1.2, 0]], false);
  u = walls(u, [[1, 2.2], [6, 2.2]], false);
  u = floorFinish(u, [-3, 2], 'ashwood');
  u = floorFinish(u, [-3, -2], 'walnut');
  u = floorFinish(u, [0, 3], 'oak');
  u = floorFinish(u, [3, -1], 'carpet');
  u = floorFinish(u, [3, 3], 'marble');
  u = roomPaint(u, [-3, 2], 'plasterSand');
  u = roomPaint(u, [3, -1], 'plasterBlue');
  u = roomPaint(u, [3, 3], 'subway');
  for (const [at, style] of [
    [[-1.2, 1.2], 'oakDoor'], [[-1.2, -1.6], 'oakDoor'], [[1, 1.55], 'oakDoor'], [[1, 3.1], 'oakDoor'],
    [[-3.6, 4], 'french'], [[-0.1, 4], 'small'], [[4.8, 4], 'small'], [[-3.5, -4], 'casement'], [[3.5, -4], 'casement'],
    [[-6, 2], 'sash'], [[-6, -2], 'sash'], [[6, -1], 'sash'],
  ] as [XY, string][]) u = opening(u, at, style);
  // Main bedroom, front left.
  u = item(u, 'bedDouble', [-4.78, 2], -90, 4);
  u = item(u, 'nightstand', [-5.65, 0.8], -90, 0);
  u = item(u, 'nightstand', [-5.65, 3.2], -90, 0);
  u = item(u, 'tableLamp', [-5.65, 0.8], 0, 0, 0.52);
  u = item(u, 'tableLamp', [-5.65, 3.2], 0, 0, 0.52);
  u = item(u, 'rug', [-4, 2], 90, 1);
  u = item(u, 'wardrobe', [-2.7, 0.37], 0, 2);
  u = item(u, 'armchair', [-2.1, 3.2], 200, 2);
  u = item(u, 'ceilingLight', [-3.6, 2], 0, 1);
  // A balcony over the front garden, through French doors.
  u = hung(u, 'balcony', [-3.6, 4.5], 0);
  u = item(u, 'bistroSet', [-4.25, 4.9], 90, 0);
  u = item(u, 'railPlanter', [-2.7, 5.43], 0, 0, 0.85);
  // Study, back left.
  u = item(u, 'desk', [-3.5, -3.52], 0, 0);
  u = item(u, 'officeChair', [-3.5, -2.85], 180, 3);
  u = item(u, 'laptop', [-3.7, -3.5], 0, 0, 0.75);
  u = item(u, 'bookshelf', [-5.715, -1.2], -90, 2);
  u = item(u, 'plant', [-1.7, -0.5], 0, 1);
  u = item(u, 'ceilingLight', [-3.6, -2], 0, 0);
  // Landing hall.
  u = item(u, 'plant', [-0.8, 3.45], 0, 2);
  u = item(u, 'ceilingLight', [-0.1, 2.6], 0, 0);
  // Children's room, back right.
  u = item(u, 'bedSingle', [4.78, -2.6], 90, 3);
  u = item(u, 'bedSingle', [4.78, 0.6], 90, 2);
  u = item(u, 'bookshelf', [1.225, -2.5], -90, 2);
  u = item(u, 'rug', [3.3, -1], 0, 3);
  u = item(u, 'ceilingLight', [3.5, -1], 0, 0);
  u = item(u, 'kidsTable', [3.1, -1], 0, 0);
  u = item(u, 'toyShelf', [2.2, -3.715], 0, 0);
  u = item(u, 'teddy', [1.95, -3.7], 0, 0, 0.8);
  u = item(u, 'playTent', [2.0, -2.55], 0, 1);
  u = item(u, 'toyBox', [3.4, 1.89], 180, 0);
  u = hung(u, 'nightLight', [3.4, 2.1], 0);
  u = hung(u, 'poster', [1.15, -0.6], 0);
  // Bathroom, front right.
  u = item(u, 'bathtub', [4.8, 3.465], 180, 0);
  u = item(u, 'toilet', [5.535, 2.7], 90, 0);
  u = item(u, 'vanity', [2.4, 2.515], 0, 2);
  u = hung(u, 'mirror', [2.4, 2.3], 0);
  u = item(u, 'ceilingLight', [3.5, 3.1], 0, 2);

  let terrain = project.terrain;
  for (let y = 4.5; y <= 13; y += 0.5) terrain = applyBrush(terrain, { x: 2.3, y }, 0.75, 'paint', 0, 3);
  for (let x = -5; x <= 2.5; x += 0.7) for (const y of [-5.2, -6.2, -7]) terrain = applyBrush(terrain, { x, y }, 0.8, 'paint', 0, 2);
  for (const [x, y, r, h] of [[-20, -18, 9, 2.4], [19, -20, 11, 3], [22, 17, 8, 1.6]]) terrain = applyBrush(terrain, { x, y }, r, 'raise', h);

  return { ...project, floors: [g, u], roofs: [{ ...makeRoof(1, { x: 0, y: 0 }, 12.24, 8.24), id: 'r_main' }], terrain, timeOfDay: 15.5 };
}
