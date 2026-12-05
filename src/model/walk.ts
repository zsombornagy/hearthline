/** First-person movement: wall, furniture and stair collision. */
import { add, mul, projectOnSegment, rotate, sub, v } from './geometry';
import type { Footprint } from './placement';
import { findRooms, roomAt } from './rooms';
import { stairHeightAt } from './stairs';
import { terrainHeight } from './terrain';
import { floorElevation, STOREY, type Project, type Terrain, type Vec2 } from './types';
import { wallLength } from './walls';

export interface Walker {
  x: number;
  y: number;
  floor: number;
  /** Stair currently being climbed. */
  stair?: string;
}

const RADIUS = 0.22;
const STEP_ON = 0.55;

type Lookup = (id: string) => (Footprint & { solid: boolean }) | undefined;

function pushOut(project: Project, floor: number, p: Vec2, lookup: Lookup): Vec2 {
  const f = project.floors[floor];
  let q = p;
  for (let pass = 0; pass < 2; pass++) {
    for (const wall of f.walls) {
      const pr = projectOnSegment(q, wall.a, wall.b);
      const min = wall.thickness / 2 + RADIUS;
      if (pr.distance >= min || pr.distance < 1e-6) continue;
      const along = pr.t * wallLength(wall);
      const throughDoor = f.openings.some((o) => o.wallId === wall.id && o.kind === 'door' && Math.abs(o.offset - along) < o.width / 2 - 0.18);
      if (!throughDoor) q = add(pr.point, mul(sub(q, pr.point), min / pr.distance));
    }
    for (const item of f.items) {
      const def = lookup(item.catalogId);
      if (!def?.solid || item.elevation > 1) continue;
      const hw = def.size[0] / 2 + RADIUS * 0.7;
      const hd = def.size[2] / 2 + RADIUS * 0.7;
      const l = rotate(sub(q, item), -item.rot);
      const ox = hw - Math.abs(l.x);
      const oy = hd - Math.abs(l.y);
      if (ox <= 0 || oy <= 0) continue;
      const out = ox < oy ? v(Math.sign(l.x || 1) * hw, l.y) : v(l.x, Math.sign(l.y || 1) * hd);
      q = add(item, rotate(out, item.rot));
    }
  }
  return q;
}

function move(project: Project, w: Walker, to: Vec2, lookup: Lookup): Walker {
  if (w.stair) {
    const base = project.floors.findIndex((f) => f.stairs.some((s) => s.id === w.stair));
    const stair = project.floors[base]?.stairs.find((s) => s.id === w.stair);
    if (!stair) return { x: to.x, y: to.y, floor: w.floor };
    if (stairHeightAt(stair, to) !== null) return { ...w, x: to.x, y: to.y };
    const h = stairHeightAt(stair, w) ?? 0;
    if (h < STEP_ON) return { x: to.x, y: to.y, floor: base };
    if (h > STOREY - STEP_ON && project.floors[base + 1]) return { x: to.x, y: to.y, floor: base + 1 };
    // The banisters stop you stepping off the side.
    return w;
  }
  for (const [base, fromTop] of [[w.floor, false], [w.floor - 1, true]] as const) {
    if (!project.floors[base] || !project.floors[base + 1]) continue;
    for (const stair of project.floors[base].stairs) {
      const h = stairHeightAt(stair, to);
      if (h === null) continue;
      const entry = fromTop ? h > STOREY - STEP_ON : h < STEP_ON;
      return entry ? { x: to.x, y: to.y, floor: w.floor, stair: stair.id } : w;
    }
  }
  const p = pushOut(project, w.floor, to, lookup);
  if (w.floor > 0 && !roomAt(findRooms(project.floors[w.floor].walls), p)) return w;
  return { x: p.x, y: p.y, floor: w.floor };
}

export function walk(project: Project, from: Walker, delta: Vec2, lookup: Lookup): Walker {
  const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.y) / 0.08));
  let w = from;
  const step = mul(delta, 1 / steps);
  for (let i = 0; i < steps; i++) {
    let next = move(project, w, add(w, step), lookup);
    // Slide along banisters and landings instead of sticking to them.
    if (next === w && step.x) next = move(project, w, v(w.x + step.x, w.y), lookup);
    if (next === w && step.y) next = move(project, w, v(w.x, w.y + step.y), lookup);
    w = next;
  }
  return w;
}

export function walkerHeight(project: Project, w: Walker, terrain: Terrain) {
  if (w.stair) {
    const base = project.floors.findIndex((f) => f.stairs.some((s) => s.id === w.stair));
    const stair = project.floors[base]?.stairs.find((s) => s.id === w.stair);
    if (stair) return floorElevation(base) + (stairHeightAt(stair, w) ?? 0);
  }
  if (w.floor === 0 && !roomAt(findRooms(project.floors[0].walls), w)) return terrainHeight(terrain, w);
  return floorElevation(w.floor);
}
