/**
 * Doors seen from above: which doors lead outside, which one is the main
 * entrance, and the lines of the usual plan symbol (the leaf and its swing).
 */
import { add, lerp2, mul, sub } from './geometry';
import { openingStyle } from './openings';
import { findRooms, wallRoomSides } from './rooms';
import type { Floor, Opening, Vec2, Wall } from './types';
import { wallDir, wallLength, wallNormal } from './walls';

export interface Doorway {
  opening: Opening;
  wall: Wall;
  /** Middle of the doorway, on the wall's centre line. */
  centre: Vec2;
  /** Unit vector pointing out of the house, for doors in outside walls. */
  out?: Vec2;
}

/** Every door on a floor, with where it is and, for outside doors, which way is out. */
export function doorways(floor: Floor): Doorway[] {
  const rooms = findRooms(floor.walls);
  const list: Doorway[] = [];
  for (const opening of floor.openings) {
    if (opening.kind !== 'door') continue;
    const wall = floor.walls.find((w) => w.id === opening.wallId);
    if (!wall) continue;
    const centre = lerp2(wall.a, wall.b, opening.offset / wallLength(wall));
    const [a, b] = wallRoomSides(wall, rooms);
    // An outside wall has a room on one side only; out is the other side.
    const out = a !== b ? mul(wallNormal(wall), a ? -1 : 1) : undefined;
    list.push({ opening, wall, centre, out });
  }
  return list;
}

/**
 * The house's main entrance: a front door in an outside wall if there is one,
 * else the widest outside door that is not a garage door, else any outside door.
 */
export function mainEntrance(floor: Floor): Doorway | undefined {
  const outside = doorways(floor).filter((d) => d.out);
  const rank = (d: Doorway) => (d.opening.style === 'front' ? 2 : openingStyle(d.opening.style).leaf === 'garage' ? 0 : 1);
  return outside.sort((p, q) => rank(q) - rank(p) || q.opening.width - p.opening.width)[0];
}

/**
 * Lines of a door's plan symbol, as polylines: each leaf drawn open at a right
 * angle into side A of the wall, where it swings in the 3D model, with the arc
 * its edge sweeps. Sliding, pocket, barn and garage doors get a line along
 * the opening instead, as they do not swing.
 */
export function doorSymbol(d: Doorway): Vec2[][] {
  const style = openingStyle(d.opening.style);
  const along = wallDir(d.wall);
  const into = wallNormal(d.wall);
  const half = d.opening.width / 2;
  if (style.leaf && ['barn', 'pocket', 'slidingGlass', 'garage'].includes(style.leaf)) {
    const shift = mul(into, d.wall.thickness / 2 + 0.04);
    return [[add(d.centre, add(mul(along, -half), shift)), add(d.centre, add(mul(along, half), shift))]];
  }
  // The same hinge sides as the 3D leaves: double doors hinge at both ends.
  const hinges = style.double ? [-1, 1] : [d.opening.flip ? 1 : -1];
  const leaf = d.opening.width / hinges.length;
  const face = mul(into, d.wall.thickness / 2);
  return hinges.flatMap((side) => {
    const hinge = add(add(d.centre, mul(along, side * half)), face);
    const shut = mul(along, -side);
    const arc = Array.from({ length: 13 }, (_, i) => {
      const t = (i / 12) * (Math.PI / 2);
      return add(hinge, mul(add(mul(shut, Math.cos(t)), mul(into, Math.sin(t))), leaf));
    });
    return [[hinge, add(hinge, mul(into, leaf))], arc];
  });
}

/** Where to stand to walk in through a doorway: `distance` outside it, facing in. */
export function approach(d: Doorway, distance: number): { at: Vec2; facing: Vec2 } {
  const out = d.out ?? wallNormal(d.wall);
  return { at: add(d.centre, mul(out, distance)), facing: sub({ x: 0, y: 0 }, out) };
}
