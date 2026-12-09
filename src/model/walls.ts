import { add, clamp, cross, dist, dot, len, lerp2, lineIntersect, mul, norm, perp, projectOnSegment, roundPt, same, sub } from './geometry';
import { uid } from './id';
import { WALL_HEIGHT, type Floor, type Opening, type Vec2, type Wall } from './types';

export const MIN_WALL = 0.2;
const EDGE_MARGIN = 0.08;

export const wallLength = (w: Wall) => dist(w.a, w.b);
export const wallDir = (w: Wall) => norm(sub(w.b, w.a));
export const wallNormal = (w: Wall) => perp(wallDir(w));

function splitWall(floor: Floor, wall: Wall, at: number[]): Floor {
  const L = wallLength(wall);
  const cuts = [0, ...at.filter((d) => d > 0.02 && d < L - 0.02).sort((p, q) => p - q), L];
  if (cuts.length === 2) return floor;
  const pieces: Wall[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    pieces.push({
      ...wall,
      id: i === 0 ? wall.id : uid('w'),
      a: roundPt(lerp2(wall.a, wall.b, cuts[i] / L)),
      b: roundPt(lerp2(wall.a, wall.b, cuts[i + 1] / L)),
    });
  }
  const openings = floor.openings.flatMap((o) => {
    if (o.wallId !== wall.id) return [o];
    const i = cuts.findIndex((c, k) => k < cuts.length - 1 && o.offset >= c && o.offset <= cuts[k + 1]);
    const piece = pieces[i];
    // An opening that no longer fits in its piece is removed.
    if (!piece || o.width + EDGE_MARGIN * 2 > wallLength(piece)) return [];
    const half = o.width / 2 + EDGE_MARGIN;
    return [{ ...o, wallId: piece.id, offset: clamp(o.offset - cuts[i], half, wallLength(piece) - half) }];
  });
  return { ...floor, openings, walls: floor.walls.flatMap((w) => (w.id === wall.id ? pieces : [w])) };
}

/**
 * Add a wall segment, splitting it and existing walls wherever they cross or
 * touch, so that the wall set always forms a planar graph. Parts that overlap
 * an existing collinear wall are skipped.
 */
export function addWall(floor: Floor, a: Vec2, b: Vec2, proto: Omit<Wall, 'id' | 'a' | 'b'>): Floor {
  const A = roundPt(a);
  const B = roundPt(b);
  const L = dist(A, B);
  if (L < MIN_WALL) return floor;
  const d = sub(B, A);
  let next = floor;
  const newCuts = [0, 1];

  for (const wall of floor.walls) {
    const wd = sub(wall.b, wall.a);
    const wl = len(wd);
    const existingCuts: number[] = [];
    for (const end of [wall.a, wall.b]) {
      const pr = projectOnSegment(end, A, B);
      if (pr.distance < 0.01) newCuts.push(pr.t);
    }
    for (const end of [A, B]) {
      const pr = projectOnSegment(end, wall.a, wall.b);
      if (pr.distance < 0.01) existingCuts.push(pr.t * wl);
    }
    const hit = lineIntersect(A, d, wall.a, wd);
    if (hit && hit.t > 1e-4 && hit.t < 1 - 1e-4 && hit.u > 1e-4 && hit.u < 1 - 1e-4) {
      newCuts.push(hit.t);
      existingCuts.push(hit.u * wl);
    }
    if (existingCuts.length) next = splitWall(next, wall, existingCuts);
  }

  const ts = [...newCuts].sort((p, q) => p - q);
  const walls = [...next.walls];
  let start = 0;
  for (const t of ts) {
    if ((t - start) * L < 0.02) continue;
    const p = roundPt(lerp2(A, B, start));
    const q = roundPt(lerp2(A, B, t));
    const mid = lerp2(p, q, 0.5);
    const covered = walls.some((w) => projectOnSegment(mid, w.a, w.b).distance < 0.01 && Math.abs(cross(wallDir(w), norm(d))) < 0.01);
    if (!covered) walls.push({ ...proto, id: uid('w'), a: p, b: q });
    start = t;
  }
  return { ...next, walls };
}

export function removeWall(floor: Floor, id: string): Floor {
  return {
    ...floor,
    walls: floor.walls.filter((w) => w.id !== id),
    openings: floor.openings.filter((o) => o.wallId !== id),
  };
}

export interface WallCorners {
  aL: Vec2;
  aR: Vec2;
  bL: Vec2;
  bR: Vec2;
}

function endCorners(walls: Wall[], wall: Wall, end: Vec2, other: Vec2) {
  const d = norm(sub(other, end));
  const h = wall.thickness / 2;
  const n = perp(d);
  const left = add(end, mul(n, h));
  const right = add(end, mul(n, -h));
  const angle = Math.atan2(d.y, d.x);
  const neighbours = walls
    .filter((w) => w.id !== wall.id && (same(w.a, end) || same(w.b, end)))
    .map((w) => {
      const nd = norm(sub(same(w.a, end) ? w.b : w.a, end));
      let rel = Math.atan2(nd.y, nd.x) - angle;
      while (rel <= 1e-6) rel += Math.PI * 2;
      return { d: nd, h: w.thickness / 2, rel };
    })
    .sort((p, q) => p.rel - q.rel);
  if (!neighbours.length) return { left, right, joined: false };

  const corner = (base: Vec2, nb: (typeof neighbours)[number], side: 1 | -1) => {
    const nbBase = add(end, mul(perp(nb.d), -side * nb.h));
    const hit = lineIntersect(base, d, nbBase, nb.d);
    if (!hit || dist(hit.point, end) > Math.max(h, nb.h) * 5) return base;
    return hit.point;
  };
  return {
    left: corner(left, neighbours[0], 1),
    right: corner(right, neighbours[neighbours.length - 1], -1),
    joined: true,
  };
}

/** Mitred footprint corners. "L" is always side A of the wall. */
export function wallCorners(walls: Wall[], wall: Wall): WallCorners {
  const atA = endCorners(walls, wall, wall.a, wall.b);
  const atB = endCorners(walls, wall, wall.b, wall.a);
  // At end b the outgoing direction is reversed, so left and right swap.
  return { aL: atA.left, aR: atA.right, bL: atB.right, bR: atB.left };
}

export interface WallPiece {
  from: number;
  to: number;
  bottom: number;
  top: number;
}

/** Solid boxes that make up a wall once its openings are cut out. */
export function wallPieces(length: number, openings: Opening[], height = WALL_HEIGHT): WallPiece[] {
  const sorted = [...openings].sort((p, q) => p.offset - q.offset);
  const pieces: WallPiece[] = [];
  let cursor = 0;
  for (const o of sorted) {
    const from = clamp(o.offset - o.width / 2, cursor, length);
    const to = clamp(o.offset + o.width / 2, from, length);
    if (from - cursor > 1e-4) pieces.push({ from: cursor, to: from, bottom: 0, top: height });
    if (o.sill > 1e-4) pieces.push({ from, to, bottom: 0, top: Math.min(o.sill, height) });
    if (o.sill + o.height < height - 1e-4) pieces.push({ from, to, bottom: o.sill + o.height, top: height });
    cursor = to;
  }
  if (length - cursor > 1e-4) pieces.push({ from: cursor, to: length, bottom: 0, top: height });
  return pieces;
}

/** Nearest valid centre offset for an opening, or null if it cannot fit. */
export function fitOpening(floor: Floor, wall: Wall, wanted: number, width: number, ignoreId?: string): number | null {
  const L = wallLength(wall);
  const half = width / 2 + EDGE_MARGIN + wall.thickness / 2;
  if (L < half * 2) return null;
  const blocked = floor.openings
    .filter((o) => o.wallId === wall.id && o.id !== ignoreId)
    .map((o) => [o.offset - o.width / 2 - width / 2 - 0.05, o.offset + o.width / 2 + width / 2 + 0.05]);
  const ok = (x: number) => x >= half - 1e-6 && x <= L - half + 1e-6 && blocked.every(([lo, hi]) => x <= lo + 1e-6 || x >= hi - 1e-6);
  const candidates = [clamp(wanted, half, L - half), ...blocked.flat()].filter(ok);
  if (!candidates.length) return null;
  const best = candidates.reduce((p, q) => (Math.abs(q - wanted) < Math.abs(p - wanted) ? q : p));
  return Math.abs(best - wanted) > width ? null : best;
}

/** Which face of the wall a point is in front of: 1 for side A, -1 for side B. */
export const wallSideAt = (wall: Wall, p: Vec2): 1 | -1 => (dot(sub(p, projectOnSegment(p, wall.a, wall.b).point), wallNormal(wall)) >= 0 ? 1 : -1);

/** The wall picked: the wall itself, or the wall an opening sits in. */
export function hostWall(floor: Floor, id: string): Wall | undefined {
  const opening = floor.openings.find((o) => o.id === id);
  return floor.walls.find((w) => w.id === (opening?.wallId ?? id));
}

export function nearestWall(walls: Wall[], p: Vec2, maxDistance: number) {
  let best: { wall: Wall; offset: number; distance: number; side: 1 | -1; point: Vec2 } | null = null;
  for (const wall of walls) {
    const pr = projectOnSegment(p, wall.a, wall.b);
    if (pr.distance <= maxDistance && (!best || pr.distance < best.distance)) {
      best = { wall, offset: pr.t * wallLength(wall), distance: pr.distance, side: wallSideAt(wall, p), point: pr.point };
    }
  }
  return best;
}
