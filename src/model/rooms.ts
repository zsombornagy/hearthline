import { uid } from './id';
import { add, mul, norm, perp, pointInPolygon, polygonArea, sub, v } from './geometry';
import { tidyLayout } from './looks';
import type { Floor, Layout, RoomStyle, Vec2, Wall } from './types';

export interface Room {
  /** Wall centre-line polygon, positive winding. */
  polygon: Vec2[];
  area: number;
  /** Outlines of free-standing rooms inside this one. */
  holes: Vec2[][];
  /** A point guaranteed to be inside the room and outside its holes. */
  inner: Vec2;
}

const key = (p: Vec2) => `${Math.round(p.x * 100)},${Math.round(p.y * 100)}`;

/**
 * Rooms found so far, by walls array. The project is never changed in place,
 * so a walls array always has the same rooms, and the cache entry goes when
 * the array is no longer used. The result is shared: it is frozen, and must
 * be copied before sorting.
 */
const cache = new WeakMap<readonly Wall[], readonly Room[]>();

/** Find the bounded faces of the planar graph formed by the walls. */
export function findRooms(walls: readonly Wall[]): readonly Room[] {
  let rooms = cache.get(walls);
  if (!rooms) {
    rooms = Object.freeze(computeRooms(walls));
    cache.set(walls, rooms);
  }
  return rooms;
}

function computeRooms(walls: readonly Wall[]): Room[] {
  const points = new Map<string, Vec2>();
  const adj = new Map<string, Set<string>>();
  const link = (p: string, q: string) => {
    if (!adj.has(p)) adj.set(p, new Set());
    adj.get(p)!.add(q);
  };
  for (const w of walls) {
    const a = key(w.a);
    const b = key(w.b);
    if (a === b) continue;
    points.set(a, w.a);
    points.set(b, w.b);
    link(a, b);
    link(b, a);
  }

  // Dead-end walls cannot bound a room.
  const queue = [...adj.keys()].filter((k) => adj.get(k)!.size < 2);
  while (queue.length) {
    const k = queue.pop()!;
    for (const n of adj.get(k) ?? []) {
      const set = adj.get(n)!;
      set.delete(k);
      if (set.size === 1) queue.push(n);
    }
    adj.delete(k);
  }

  const sorted = new Map<string, string[]>();
  for (const [k, set] of adj) {
    const p = points.get(k)!;
    const angle = (q: string) => Math.atan2(points.get(q)!.y - p.y, points.get(q)!.x - p.x);
    sorted.set(k, [...set].sort((s, t) => angle(s) - angle(t)));
  }

  const visited = new Set<string>();
  const rooms: Room[] = [];
  for (const [start, list] of sorted) {
    for (const first of list) {
      let from = start;
      let to = first;
      const loop: string[] = [];
      while (!visited.has(`${from}>${to}`)) {
        visited.add(`${from}>${to}`);
        loop.push(from);
        const out = sorted.get(to)!;
        const i = out.indexOf(from);
        const next = out[(i - 1 + out.length) % out.length];
        from = to;
        to = next;
      }
      if (loop.length < 3) continue;
      const polygon = loop.map((k) => points.get(k)!);
      const area = polygonArea(polygon);
      if (area > 0.5) rooms.push({ polygon, area, holes: [], inner: polygon[0] });
    }
  }
  for (const room of rooms) {
    room.holes = rooms.filter((r) => r.area < room.area && r.polygon.every((p) => !room.polygon.some((q) => key(p) === key(q)) && pointInPolygon(p, room.polygon))).map((r) => r.polygon);
    room.inner = interiorPoint(room.polygon, room.holes);
  }
  return rooms;
}

const within = (p: Vec2, room: Pick<Room, 'polygon' | 'holes'>) => pointInPolygon(p, room.polygon) && !room.holes.some((h) => pointInPolygon(p, h));

function interiorPoint(poly: Vec2[], holes: Vec2[][]): Vec2 {
  const free = (p: Vec2) => within(p, { polygon: poly, holes });
  const c = mul(poly.reduce(add, v(0, 0)), 1 / poly.length);
  if (free(c)) return c;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const m = mul(add(a, b), 0.5);
    for (const s of [0.3, -0.3, 0.1, -0.1]) {
      const p = add(m, mul(perp(norm(sub(b, a))), s));
      if (free(p)) return p;
    }
  }
  return c;
}

/** Rooms have no stored id; selections name them by their inner point. */
export const roomId = (room: Room) => `${room.inner.x},${room.inner.y}`;
export const roomById = (rooms: readonly Room[], id: string) => rooms.find((r) => roomId(r) === id);

export const roomAt = (rooms: readonly Room[], p: Vec2) =>
  rooms.filter((r) => pointInPolygon(p, r.polygon)).sort((a, b) => a.area - b.area)[0];

export const DEFAULT_FLOOR = 'oak';

/** The style that applies to a room: the last one inside it. */
function styleOf(floor: Floor, room: Room): RoomStyle | undefined {
  for (let i = floor.roomStyles.length - 1; i >= 0; i--) {
    if (within(floor.roomStyles[i].at, room)) return floor.roomStyles[i];
  }
  return undefined;
}

export const roomFloorMaterial = (floor: Floor, room: Room): string => styleOf(floor, room)?.floor ?? DEFAULT_FLOOR;
export const roomFloorTint = (floor: Floor, room: Room): string | undefined => styleOf(floor, room)?.tint;
export const roomFloorLayout = (floor: Floor, room: Room): Layout | undefined => styleOf(floor, room)?.layout;

/** A room's style written over the old ones, leaving out what is as it comes. */
function setStyle(floor: Floor, room: Room, material: string, tint: string | undefined, layout: Layout | undefined): Floor {
  const kept: RoomStyle[] = floor.roomStyles.filter((s) => !within(s.at, room));
  return { ...floor, roomStyles: [...kept, { at: room.inner, floor: material, ...(tint ? { tint } : {}), ...(layout ? { layout } : {}) }] };
}

/** Lay a finish in a room; tint and layout are kept unless a new tint is given (null clears it). */
export function paintRoom(floor: Floor, room: Room, material: string, tint?: string | null): Floor {
  const t = tint === undefined ? roomFloorTint(floor, room) : tint ?? undefined;
  return setStyle(floor, room, material, t, roomFloorLayout(floor, room));
}

/** Lay the room's floor texture differently; undefined puts it back as it comes. */
export function layRoom(floor: Floor, room: Room, layout: Layout | undefined): Floor {
  return setStyle(floor, room, roomFloorMaterial(floor, room), roomFloorTint(floor, room), tidyLayout(layout));
}

/** When walls change, new rooms keep the finish of the room they were cut from. */
export function keepFloors(before: Floor, after: Floor): Floor {
  const old = findRooms(before.walls);
  const added: RoomStyle[] = [];
  for (const room of findRooms(after.walls)) {
    if (after.roomStyles.some((s) => within(s.at, room))) continue;
    const source = roomAt(old, room.inner);
    const style = source && styleOf(before, source);
    if (style && (style.floor !== DEFAULT_FLOOR || style.tint || style.layout)) added.push({ ...style, at: room.inner });
  }
  return added.length ? { ...after, roomStyles: [...after.roomStyles, ...added] } : after;
}

/** For each wall side (A, B): is there a room next to it? */
export function wallRoomSides(wall: Wall, rooms: readonly Room[]): [boolean, boolean] {
  const mid = mul(add(wall.a, wall.b), 0.5);
  const n = perp(norm(sub(wall.b, wall.a)));
  const probe = wall.thickness / 2 + 0.05;
  return [!!roomAt(rooms, add(mid, mul(n, probe))), !!roomAt(rooms, add(mid, mul(n, -probe)))];
}

/** Copies of the walls that separate a room from the outdoors, for a new storey. */
export function outerWalls(floor: Floor): Wall[] {
  const rooms = findRooms(floor.walls);
  return floor.walls.filter((w) => wallRoomSides(w, rooms).filter(Boolean).length === 1).map((w) => ({ ...w, id: uid('w') }));
}
