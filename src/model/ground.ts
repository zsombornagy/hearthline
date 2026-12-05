import { projectOnSegment } from './geometry';
import { findRooms, roomAt, type Room } from './rooms';
import { terrainHeight, vertexPosition } from './terrain';
import { BASE, floorElevation, type Floor, type Project, type Terrain, type Vec2 } from './types';

/** Terrain with the area under and right around the ground floor levelled. */
export function levelledTerrain(terrain: Terrain, ground: Floor): Terrain {
  if (!ground.walls.length) return terrain;
  const rooms = findRooms(ground.walls);
  const heights = terrain.heights.map((h, k) => {
    if (h === 0) return 0;
    const p = vertexPosition(terrain, k % terrain.res, Math.floor(k / terrain.res));
    const near = roomAt(rooms, p) || ground.walls.some((w) => projectOnSegment(p, w.a, w.b).distance < 0.8);
    return near ? 0 : h;
  });
  return { ...terrain, heights };
}

/** World height that something standing at p on a floor rests on. */
export function supportHeight(project: Project, floorIndex: number, p: Vec2, rooms: Room[], terrain: Terrain) {
  if (floorIndex === 0 && !roomAt(rooms, p)) return terrainHeight(terrain, p);
  return project.floors[floorIndex] ? floorElevation(floorIndex) : BASE;
}
