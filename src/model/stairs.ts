/**
 * Staircases. Each shape is described once, in a local frame, and that layout
 * drives the 3D model, the floor opening, the guard rails, the fit check and
 * walking. Local +y is the direction of the first step; the origin is the
 * centre of the bounding box.
 */
import { add, cross, dist, dot, lerp2, mul, norm, perp, pointInPolygon, projectOnSegment, rotate, snap, sub, v } from './geometry';
import { findRooms, roomAt } from './rooms';
import { STOREY, type Floor, type Stair, type StairShape, type Vec2, type Wall } from './types';
import { wallLength } from './walls';

export const STAIR_STEPS = 16;
export const STAIR_TREAD = 0.27;
/** Length of a straight flight. */
export const STAIR_RUN = STAIR_STEPS * STAIR_TREAD;
export const STAIR_RISE = STOREY / STAIR_STEPS;
export const SPIRAL_SWEEP = (300 * Math.PI) / 180;
export const SPIRAL_POLE = 0.12;

export const STAIR_SHAPES: { id: StairShape; name: string }[] = [
  { id: 'straight', name: 'Straight' },
  { id: 'l', name: 'L-shaped' },
  { id: 'u', name: 'U-shaped' },
  { id: 'spiral', name: 'Spiral' },
];

export interface Step {
  poly: Vec2[];
  /** Height of the walking surface above the lower floor. */
  top: number;
  landing?: boolean;
}
/** A point on a banister: plan position and the height of the surface below it. */
export interface RailPoint extends Vec2 {
  h: number;
}
export interface StairLayout {
  size: [number, number];
  steps: Step[];
  /** Convex pieces cut out of the floor above and the ceiling below. */
  openings: Vec2[][];
  /** Boundary of the opening. */
  outline: Vec2[];
  /** Index of the outline edge where you step off upstairs. */
  arrival: number;
  /** Space that walls must stay out of. */
  clearance: Vec2[];
  /** Start of the first step and end of the last, with the direction of travel. */
  bottom: { at: Vec2; dir: Vec2 };
  top: { at: Vec2; dir: Vec2 };
  banisters: RailPoint[][];
  /** For each banister, the side it is on for someone walking up. */
  sides: Side[];
  /** Walking height at a local point, or null where there is no step. */
  height: (p: Vec2) => number | null;
}

export type Side = 'left' | 'right';
type Spec = Pick<Stair, 'width' | 'shape' | 'mirror'>;
const box = (x0: number, y0: number, x1: number, y1: number) => [v(x0, y0), v(x1, y0), v(x1, y1), v(x0, y1)];
const within = (p: Vec2, x0: number, y0: number, x1: number, y1: number) => p.x >= x0 - 1e-9 && p.x <= x1 + 1e-9 && p.y >= y0 - 1e-9 && p.y <= y1 + 1e-9;
const rail = (x: number, y: number, h: number): RailPoint => ({ x, y, h });

/** `count` treads from `start`, advancing by `along` and as wide as `across`. */
function flight(start: Vec2, along: Vec2, across: Vec2, count: number, first: number): Step[] {
  return Array.from({ length: count }, (_, i) => {
    const a = add(start, mul(along, i * STAIR_TREAD));
    const b = add(start, mul(along, (i + 1) * STAIR_TREAD));
    return { poly: [a, add(a, across), add(b, across), b], top: STAIR_RISE * (first + i) };
  });
}

function straight(w: number): StairLayout {
  const x = w / 2;
  const y = STAIR_RUN / 2;
  return {
    size: [w, STAIR_RUN],
    steps: flight(v(-x, -y), v(0, 1), v(w, 0), STAIR_STEPS, 1),
    openings: [box(-x, -y, x, y)],
    outline: box(-x, -y, x, y),
    arrival: 2,
    clearance: box(-x, -y, x, y),
    bottom: { at: v(0, -y), dir: v(0, 1) },
    top: { at: v(0, y), dir: v(0, 1) },
    banisters: [-1, 1].map((s) => [rail(s * (x - 0.04), -y, 0), rail(s * (x - 0.04), y, STOREY)]),
    sides: ['right', 'left'],
    height: (p) => (within(p, -x, -y, x, y) ? ((p.y + y) / STAIR_RUN) * STOREY : null),
  };
}

/** Flights of 7 and 8 treads around a square landing. */
const FIRST = 7;
const SECOND = STAIR_STEPS - FIRST - 1;
const A = FIRST * STAIR_TREAD;
const B = SECOND * STAIR_TREAD;
const MID = STAIR_RISE * (FIRST + 1);
const lower = (along: number) => (along / A) * STAIR_RISE * FIRST;
const upper = (along: number) => MID + (along / B) * (STOREY - MID);

function lShape(w: number): StairLayout {
  const size: [number, number] = [w + B, A + w];
  const outline = [v(0, 0), v(w, 0), v(w, A), v(w + B, A), v(w + B, A + w), v(0, A + w)];
  return {
    size,
    steps: [...flight(v(0, 0), v(0, 1), v(w, 0), FIRST, 1), { poly: box(0, A, w, A + w), top: MID, landing: true }, ...flight(v(w, A), v(1, 0), v(0, w), SECOND, FIRST + 2)],
    openings: [box(0, 0, w, A + w), box(w, A, w + B, A + w)],
    outline,
    arrival: 3,
    clearance: outline,
    bottom: { at: v(w / 2, 0), dir: v(0, 1) },
    top: { at: v(w + B, A + w / 2), dir: v(1, 0) },
    banisters: [
      [rail(0.04, 0, 0), rail(0.04, A, MID), rail(0.04, A + w - 0.04, MID), rail(w, A + w - 0.04, MID), rail(w + B, A + w - 0.04, STOREY)],
      [rail(w - 0.04, 0, 0), rail(w - 0.04, A + 0.04, MID), rail(w, A + 0.04, MID), rail(w + B, A + 0.04, STOREY)],
    ],
    sides: ['right', 'left'],
    height: (p) => (within(p, 0, 0, w, A) ? lower(p.y) : within(p, 0, A, w, A + w) ? MID : within(p, w, A, w + B, A + w) ? upper(p.x - w) : null),
  };
}

function uShape(w: number): StairLayout {
  // The second flight is one tread longer, so it starts at y = 0.
  const turn = B;
  const start = B - A;
  const outline = [v(0, start), v(w, start), v(w, 0), v(2 * w, 0), v(2 * w, turn + w), v(0, turn + w)];
  return {
    size: [2 * w, turn + w],
    steps: [...flight(v(0, start), v(0, 1), v(w, 0), FIRST, 1), { poly: box(0, turn, 2 * w, turn + w), top: MID, landing: true }, ...flight(v(w, turn), v(0, -1), v(w, 0), SECOND, FIRST + 2)],
    openings: [box(0, start, w, turn), box(w, 0, 2 * w, turn), box(0, turn, 2 * w, turn + w)],
    outline,
    arrival: 2,
    clearance: outline,
    bottom: { at: v(w / 2, start), dir: v(0, 1) },
    top: { at: v(1.5 * w, 0), dir: v(0, -1) },
    banisters: [
      [rail(0.04, start, 0), rail(0.04, turn, MID), rail(0.04, turn + w - 0.04, MID), rail(2 * w - 0.04, turn + w - 0.04, MID), rail(2 * w - 0.04, turn, MID), rail(2 * w - 0.04, 0, STOREY)],
      [rail(w - 0.04, start, 0), rail(w - 0.04, turn, MID)],
      [rail(w + 0.04, turn, MID), rail(w + 0.04, 0, STOREY)],
    ],
    sides: ['right', 'left', 'left'],
    height: (p) => {
      if (within(p, 0, turn, 2 * w, turn + w)) return MID;
      if (within(p, 0, start, w, turn)) return lower(p.y - start);
      return within(p, w, 0, 2 * w, turn) ? upper(turn - p.y) : null;
    },
  };
}

function spiral(w: number): StairLayout {
  const R = w + SPIRAL_POLE;
  const at = (angle: number, r = R) => v(Math.cos(angle) * r, Math.sin(angle) * r);
  const angle = (i: number) => (SPIRAL_SWEEP * i) / STAIR_STEPS;
  const steps = Array.from({ length: STAIR_STEPS }, (_, i) => ({ poly: [v(0, 0), at(angle(i)), at(angle(i + 0.5), R), at(angle(i + 1))], top: STAIR_RISE * (i + 1) }));
  const outline = [v(0, 0), ...Array.from({ length: STAIR_STEPS * 2 + 1 }, (_, i) => at(angle(i / 2)))];
  const mid = (R + SPIRAL_POLE) / 2;
  return {
    size: [2 * R, 2 * R],
    steps,
    openings: steps.map((s) => s.poly),
    outline,
    arrival: outline.length - 1,
    clearance: Array.from({ length: 32 }, (_, i) => at((i / 32) * Math.PI * 2)),
    bottom: { at: at(0, mid), dir: v(0, 1) },
    top: { at: at(SPIRAL_SWEEP, mid), dir: v(-Math.sin(SPIRAL_SWEEP), Math.cos(SPIRAL_SWEEP)) },
    banisters: [Array.from({ length: STAIR_STEPS + 1 }, (_, i) => ({ ...at(angle(i), R - 0.04), h: STAIR_RISE * i }))],
    sides: ['left'],
    height: (p) => {
      const r = Math.hypot(p.x, p.y);
      const a = (Math.atan2(p.y, p.x) + Math.PI * 2) % (Math.PI * 2);
      return r < SPIRAL_POLE || r > R || a > SPIRAL_SWEEP ? null : (a / SPIRAL_SWEEP) * STOREY;
    },
  };
}

const SHAPES = { straight, l: lShape, u: uShape, spiral };
const cache = new Map<string, StairLayout>();

/** Layout in the stair's local frame, centred and mirrored as requested. */
export function stairLayout({ width, shape = 'straight', mirror = false }: Spec): StairLayout {
  const key = `${shape}:${width}:${mirror}`;
  let layout = cache.get(key);
  if (layout) return layout;
  const raw = (SHAPES[shape] ?? straight)(width);
  const xs = raw.clearance.map((p) => p.x);
  const ys = raw.clearance.map((p) => p.y);
  // Straight and spiral layouts are already centred on their own axis.
  const centre = shape === 'l' || shape === 'u' ? v((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2) : v(0, 0);
  const flip = mirror ? -1 : 1;
  const move = <P extends Vec2>(p: P): P => ({ ...p, x: (p.x - centre.x) * flip, y: p.y - centre.y });
  const way = (d: { at: Vec2; dir: Vec2 }) => ({ at: move(d.at), dir: v(d.dir.x * flip, d.dir.y) });
  layout = {
    size: raw.size,
    steps: raw.steps.map((s) => ({ ...s, poly: s.poly.map(move) })),
    openings: raw.openings.map((o) => o.map(move)),
    outline: raw.outline.map(move),
    arrival: raw.arrival,
    clearance: raw.clearance.map(move),
    bottom: way(raw.bottom),
    top: way(raw.top),
    banisters: raw.banisters.map((line) => line.map(move)),
    sides: mirror ? raw.sides.map((x) => (x === 'left' ? 'right' : 'left')) : raw.sides,
    height: (p) => raw.height(v(p.x * flip + centre.x, p.y + centre.y)),
  };
  cache.set(key, layout);
  return layout;
}

export const toLocal = (stair: Stair, p: Vec2) => rotate(sub(p, stair), -stair.rot);
export const toWorld = (stair: Stair, p: Vec2) => add(stair, rotate(p, stair.rot));

/** Height above the lower floor, or null where there is no step. */
export const stairHeightAt = (stair: Stair, p: Vec2) => stairLayout(stair).height(toLocal(stair, p));

export const stairOpenings = (stair: Stair) => stairLayout(stair).openings.map((o) => o.map((p) => toWorld(stair, p)));

/** Boundary of the floor opening above a stair, in world space. */
export const stairOutline = (stair: Stair) => stairLayout(stair).outline.map((p) => toWorld(stair, p));

/** The ends of the edge where the stair arrives upstairs, in world space. */
export function arrivalEdge(stair: Stair): [Vec2, Vec2] {
  const { outline, arrival } = stairLayout(stair);
  return [toWorld(stair, outline[arrival]), toWorld(stair, outline[(arrival + 1) % outline.length])];
}

/** Guard rails around the opening upstairs, leaving out the arrival and stretches along walls. */
export function guardRuns(upperFloor: Floor, stair: Stair): [Vec2, Vec2][] {
  const { outline, arrival } = stairLayout(stair);
  const points = outline.map((p) => toWorld(stair, p));
  const runs: [Vec2, Vec2][] = [];
  points.forEach((a, i) => {
    if (i === arrival) return;
    const b = points[(i + 1) % points.length];
    const count = Math.max(1, Math.ceil(dist(a, b) / 0.1));
    let from: Vec2 | null = null;
    for (let k = 0; k < count; k++) {
      const m = lerp2(a, b, (k + 0.5) / count);
      const walled = upperFloor.walls.some((w) => projectOnSegment(m, w.a, w.b).distance < w.thickness / 2 + 0.12);
      if (!walled) from ??= lerp2(a, b, k / count);
      if (from && (walled || k === count - 1)) {
        const to = lerp2(a, b, (walled ? k : k + 1) / count);
        if (dist(from, to) > 0.15) runs.push([from, to]);
        from = null;
      }
    }
  });
  return runs;
}

/** Is this banister of a stair running along a wall of `floor`? */
export function banisterWalled(floor: Floor, stair: Stair, line: RailPoint[]): boolean {
  const pts = line.map((p) => toWorld(stair, p));
  let near = 0;
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    for (let k = 0; k < 4; k++) {
      const m = lerp2(pts[i], pts[i + 1], (k + 0.5) / 4);
      total++;
      if (floor.walls.some((w) => projectOnSegment(m, w.a, w.b).distance < w.thickness / 2 + 0.15)) near++;
    }
  }
  return total > 0 && near / total > 0.6;
}

/** Which sides get a railing: the stair's own choice, or every side that is not against a wall. */
export function stairRails(floor: Floor | undefined, stair: Stair): { left: boolean; right: boolean; top: boolean } {
  const layout = stairLayout(stair);
  const auto = (side: Side) => !floor || layout.banisters.some((line, i) => layout.sides[i] === side && !banisterWalled(floor, stair, line));
  return { left: stair.rails?.left ?? auto('left'), right: stair.rails?.right ?? auto('right'), top: stair.rails?.top ?? true };
}

/** Slide a stair flush against a wall that runs alongside one of its sides. */
export function snapStair(floor: Floor, stair: Stair, reach = 0.4): Stair {
  const { size } = stairLayout(stair);
  let next = stair;
  // Once per axis, so a stair can settle into a corner.
  for (const [local, across, length] of [[v(0, 1), size[0], size[1]], [v(1, 0), size[1], size[0]]] as const) {
    const axis = rotate(local, stair.rot);
    let best: { shift: Vec2; by: number } | null = null;
    for (const w of floor.walls) {
      const d = norm(sub(w.b, w.a));
      if (Math.abs(cross(d, axis)) > 0.05) continue;
      const along = dot(sub(next, w.a), d);
      if (along < -length / 2 || along > wallLength(w) + length / 2) continue;
      const n = perp(d);
      const offset = dot(sub(next, w.a), n);
      const wanted = Math.sign(offset || 1) * (w.thickness / 2 + across / 2 + 0.005);
      const by = Math.abs(wanted - offset);
      if (by < reach && (!best || by < best.by)) best = { shift: mul(n, wanted - offset), by };
    }
    if (best) next = { ...next, ...add(next, best.shift) };
  }
  return next;
}

/** Does any wall enter this local polygon? */
function walled(floor: Floor, stair: Stair, area: Vec2[], doorsOpen: boolean) {
  return floor.walls.some((w: Wall) => {
    const L = wallLength(w);
    const n = perp(norm(sub(w.b, w.a)));
    const steps = Math.ceil(L / 0.05);
    // The centre line and both faces, pulled in slightly so flush walls are fine.
    const offsets = [0, w.thickness / 2 - 0.03, 0.03 - w.thickness / 2];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * L;
      if (doorsOpen && floor.openings.some((o) => o.wallId === w.id && o.kind === 'door' && Math.abs(o.offset - t) < o.width / 2)) continue;
      const c = lerp2(w.a, w.b, t / L);
      if (offsets.some((k) => pointInPolygon(toLocal(stair, add(c, mul(n, k))), area))) return true;
    }
    return false;
  });
}

const LANDING = 0.5;
/** The patch of floor needed to step on or off, in the local frame. */
function landing({ at, dir }: { at: Vec2; dir: Vec2 }, sign: 1 | -1) {
  const side = mul(perp(dir), 0.2);
  const near = add(at, mul(dir, 0.02 * sign));
  const far = add(at, mul(dir, LANDING * sign));
  return [add(near, side), add(far, side), sub(far, side), sub(near, side)];
}

/** Sample points spread over the steps of a stair, in world space. */
const footprint = (stair: Stair) =>
  stairLayout(stair).steps.flatMap(({ poly }) => {
    const c = mul(poly.reduce(add, v(0, 0)), 1 / poly.length);
    return [c, ...poly.map((p) => lerp2(p, c, 0.15))].map((p) => toWorld(stair, p));
  });

/** Why a stair cannot go here, or null when it fits. `upperFloor` is the floor it leads to. */
export function stairProblem(lowerFloor: Floor, upperFloor: Floor, stair: Stair): string | null {
  const layout = stairLayout(stair);
  if (walled(lowerFloor, stair, layout.clearance, false) || walled(upperFloor, stair, layout.clearance, false)) return 'A wall runs through the stairs.';
  if (walled(lowerFloor, stair, landing(layout.bottom, -1), true)) return 'Leave room to step on at the bottom.';
  if (walled(upperFloor, stair, landing(layout.top, 1), true)) return 'Leave room to step off at the top.';
  const arrive = toWorld(stair, add(layout.top.at, mul(layout.top.dir, 0.3)));
  if (!roomAt(findRooms(upperFloor.walls), arrive)) return 'The top of the stairs must arrive inside the house.';
  const clash = lowerFloor.stairs.some((o) => o.id !== stair.id && (footprint(stair).some((p) => stairHeightAt(o, p) !== null) || footprint(o).some((p) => stairHeightAt(stair, p) !== null)));
  return clash ? 'Another staircase is in the way.' : null;
}

export const quarterTurn = (rot: number, direction: number) => snap(rot + (direction * Math.PI) / 2, Math.PI / 2);
