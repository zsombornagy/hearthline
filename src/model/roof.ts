import { uid } from './id';
import type { Floor, Roof, Vec2 } from './types';

/** A roof covering the bounding box of a floor's walls. */
export function roofForFloor(floor: Floor, floorIndex: number): Roof | null {
  if (!floor.walls.length) return null;
  const pts = floor.walls.flatMap((w) => [w.a, w.b]);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const t = Math.max(...floor.walls.map((w) => w.thickness));
  const width = Math.max(...xs) - Math.min(...xs) + t;
  const depth = Math.max(...ys) - Math.min(...ys) + t;
  return makeRoof(floorIndex, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }, width, depth);
}

export function makeRoof(floorIndex: number, centre: Vec2, width: number, depth: number): Roof {
  // The ridge runs along local x, so keep x as the longer side.
  const turn = depth > width;
  return {
    id: uid('r'),
    floorIndex,
    x: centre.x,
    y: centre.y,
    width: turn ? depth : width,
    depth: turn ? width : depth,
    rot: turn ? Math.PI / 2 : 0,
    type: 'gable',
    pitch: 32,
    overhang: 0.45,
    material: 'roofSlate',
    gableMaterial: 'plasterWhite',
  };
}

export type P3 = [number, number, number];

export interface RoofShape {
  /** Sloped (or flat) covering surfaces, each a convex polygon seen from above. */
  planes: P3[][];
  /** Vertical infill polygons under the covering (gable ends). */
  gables: P3[][];
}

/**
 * Roof surfaces in the roof's local frame, y = 0 at the top of the walls.
 * Eaves drop below zero by the overhang so the slope passes through the wall top.
 */
export function roofShape(roof: Roof): RoofShape {
  const { type, overhang: o } = roof;
  const hw = roof.width / 2;
  const hd = roof.depth / 2;
  const X = hw + o;
  const Z = hd + o;
  const k = Math.tan((roof.pitch * Math.PI) / 180);
  const eave = -o * k;
  if (type === 'flat') {
    return { planes: [[[-X, 0.12, -Z], [-X, 0.12, Z], [X, 0.12, Z], [X, 0.12, -Z]]], gables: [] };
  }
  if (type === 'shed') {
    const high = (roof.depth + o) * k;
    const top = roof.depth * k;
    return {
      planes: [[[-X, high, -Z], [-X, eave, Z], [X, eave, Z], [X, high, -Z]]],
      gables: [
        [[-hw, 0, hd], [-hw, 0, -hd], [-hw, top, -hd]],
        [[hw, 0, -hd], [hw, 0, hd], [hw, top, -hd]],
        [[hw, 0, -hd], [hw, top, -hd], [-hw, top, -hd], [-hw, 0, -hd]],
      ],
    };
  }
  const ridge = hd * k;
  if (type === 'gable') {
    return {
      planes: [
        [[-X, eave, Z], [X, eave, Z], [X, ridge, 0], [-X, ridge, 0]],
        [[X, eave, -Z], [-X, eave, -Z], [-X, ridge, 0], [X, ridge, 0]],
      ],
      gables: [
        [[-hw, 0, -hd], [-hw, 0, hd], [-hw, ridge, 0]],
        [[hw, 0, hd], [hw, 0, -hd], [hw, ridge, 0]],
      ],
    };
  }
  const r = Math.max(0, hw - hd);
  return {
    planes: [
      [[-X, eave, Z], [X, eave, Z], [r, ridge, 0], [-r, ridge, 0]],
      [[X, eave, -Z], [-X, eave, -Z], [-r, ridge, 0], [r, ridge, 0]],
      [[X, eave, Z], [X, eave, -Z], [r, ridge, 0]],
      [[-X, eave, -Z], [-X, eave, Z], [-r, ridge, 0]],
    ],
    gables: [],
  };
}
