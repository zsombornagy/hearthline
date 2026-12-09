/** Edits the building tools make, kept free of the 3D scene so they can be tested. */
import { add, mul, v } from './geometry';
import { findRooms, roomAt } from './rooms';
import type { Floor, Vec2, Wall } from './types';
import { addWall, wallNormal } from './walls';

export type WallProto = Omit<Wall, 'id' | 'a' | 'b'>;
export const OUTER_WALL: WallProto = { thickness: 0.2, matA: 'plasterWhite', matB: 'siding' };
export const INNER_WALL: WallProto = { thickness: 0.12, matA: 'plasterWhite', matB: 'plasterWhite' };
/** Smallest side of a room drawn as a rectangle. */
export const MIN_ROOM = 0.8;

/** Walls drawn inside an existing room are thin partitions; others are outer walls. */
export const wallProtoFor = (floor: Floor, a: Vec2, b: Vec2) => (roomAt(findRooms(floor.walls), mul(add(a, b), 0.5)) ? INNER_WALL : OUTER_WALL);

/** Draw a wall, choosing its kind from where it goes. */
export const drawWall = (floor: Floor, a: Vec2, b: Vec2) => addWall(floor, a, b, wallProtoFor(floor, a, b));

/** Four walls round the rectangle with opposite corners a and b. */
export function addRectangleRoom(floor: Floor, a: Vec2, b: Vec2): Floor {
  const lo = v(Math.min(a.x, b.x), Math.min(a.y, b.y));
  const hi = v(Math.max(a.x, b.x), Math.max(a.y, b.y));
  if (hi.x - lo.x < MIN_ROOM || hi.y - lo.y < MIN_ROOM) return floor;
  const corners = [lo, v(hi.x, lo.y), hi, v(lo.x, hi.y)];
  // Each wall's kind is decided against the floor as it was, so all four match.
  return corners.reduce((f, p, i) => addWall(f, p, corners[(i + 1) % 4], wallProtoFor(floor, p, corners[(i + 1) % 4])), floor);
}

/** Just off the middle of a wall face, on side 1 (A) or -1 (B). */
const besideFace = (w: Wall, side: number) => add(mul(add(w.a, w.b), 0.5), mul(wallNormal(w), side * (w.thickness / 2 + 0.08)));

/**
 * Paint one face of a wall. With `wholeRoom`, every wall face of the room that
 * face looks into is painted instead.
 */
export function paintWallFace(floor: Floor, wallId: string, side: 1 | -1, material: string, wholeRoom = false): Floor {
  const wall = floor.walls.find((w) => w.id === wallId);
  if (!wall) return floor;
  const room = wholeRoom ? roomAt(findRooms(floor.walls), besideFace(wall, side)) : undefined;
  return {
    ...floor,
    walls: floor.walls.map((w) => {
      if (!room) return w.id === wallId ? { ...w, [side > 0 ? 'matA' : 'matB']: material } : w;
      const faces = (s: number) => !!roomAt([room], besideFace(w, s));
      return faces(1) ? { ...w, matA: material } : faces(-1) ? { ...w, matB: material } : w;
    }),
  };
}
