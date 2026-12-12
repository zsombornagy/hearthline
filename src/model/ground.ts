import { projectOnSegment } from './geometry';
import { findRooms, roomAt, type Room } from './rooms';
import { drawnHeight } from './surround';
import { vertexPosition } from './terrain';
import { BASE, floorElevation, type Floor, type Project, type Terrain, type Vec2 } from './types';

/** Ground within this distance of the outer walls is level with the house. */
const PAD = 0.8;
/** Beyond the pad, the ground slopes back to its own height over this distance. */
const SLOPE = 2.2;

/**
 * The terrain as the house sees it: heights measured from the house's own
 * ground level (`houseLevel`), so the floors keep their usual heights
 * whether the house is dug in or lifted up. With `levelGround`, the ground
 * under the house and a pad around it meet the house, and slope back to
 * the garden's own height a little further out.
 */
export function levelledTerrain(terrain: Terrain, ground: Floor, houseLevel = 0, levelGround = true): Terrain {
  const level = levelGround && ground.walls.length > 0;
  if (!level && houseLevel === 0) return terrain;
  const rooms = level ? findRooms(ground.walls) : [];
  const heights = terrain.heights.map((raw, k) => {
    const h = raw - houseLevel;
    if (!level || h === 0) return h;
    const p = vertexPosition(terrain, k % terrain.res, Math.floor(k / terrain.res));
    if (roomAt(rooms, p)) return 0;
    let d = Infinity;
    for (const w of ground.walls) d = Math.min(d, projectOnSegment(p, w.a, w.b).distance);
    if (d >= PAD + SLOPE) return h;
    const t = Math.max(0, (d - PAD) / SLOPE);
    return h * t * t * (3 - 2 * t);
  });
  return { ...terrain, heights };
}

/** The house level at which it sits on the ground: the middle height of the ground under it. */
export function groundLevelUnder(terrain: Terrain, ground: Floor): number {
  const rooms = findRooms(ground.walls);
  const under: number[] = [];
  terrain.heights.forEach((h, k) => {
    const p = vertexPosition(terrain, k % terrain.res, Math.floor(k / terrain.res));
    if (roomAt(rooms, p) || ground.walls.some((w) => projectOnSegment(p, w.a, w.b).distance < PAD)) under.push(h);
  });
  if (!under.length) return 0;
  under.sort((a, b) => a - b);
  return Math.round(under[Math.floor(under.length / 2)] * 20) / 20;
}

/** Height of the ground at p, on the plot or beyond it; `terrain` is the levelled one. */
export const groundHeight = (house: Pick<Project, 'houseLevel' | 'surroundings'>, terrain: Terrain, p: Vec2) => drawnHeight(terrain, p, -house.houseLevel, house.surroundings);

/** World height that something standing at p on a floor rests on. */
export function supportHeight(project: Project, floorIndex: number, p: Vec2, rooms: readonly Room[], terrain: Terrain) {
  if (floorIndex === 0 && !roomAt(rooms, p)) return groundHeight(project, terrain, p);
  return project.floors[floorIndex] ? floorElevation(floorIndex) : BASE;
}
