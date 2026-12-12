/** First-person movement: wall, furniture and stair collision. */
import { add, lineIntersect, mul, pointInPolygon, projectOnSegment, rotate, sub, v } from './geometry';
import { sizeOf, type Footprint } from './placement';
import { findRooms, roomAt } from './rooms';
import { arrivalEdge, stairHeightAt, stairLayout, toLocal } from './stairs';
import { placeOf } from './places';
import { landHeight, outside } from './surround';
import { terrainHeight } from './terrain';
import { floorElevation, STOREY, type Project, type Stair, type Terrain, type Vec2 } from './types';
import { wallLength } from './walls';

export interface Walker {
  x: number;
  y: number;
  floor: number;
  /** Stair currently being climbed. */
  stair?: string;
}

const RADIUS = 0.25;
/** Eye height above the surface walked on. */
export const EYE = 1.62;
const STEP_ON = 0.55;

type Lookup = (id: string) => (Footprint & { solid: boolean; walkable?: number }) | undefined;

/** A deck, terrace or balcony under p, with the height of its top above the item's base. */
function deckAt(f: Project['floors'][number], p: Vec2, lookup: Lookup) {
  for (const item of f.items) {
    const def = lookup(item.catalogId);
    if (def?.walkable === undefined) continue;
    const l = rotate(sub(p, item), -item.rot);
    const [w, , d] = sizeOf(item, def);
    // Keep the head inside the railings; a balcony reaches back through the wall to the door.
    const margin = 0.15;
    const back = def.mount === 'wall' ? 0.35 : margin;
    if (Math.abs(l.x) <= w / 2 - margin && l.y <= d / 2 - margin && l.y >= -d / 2 - back + margin) return { item, top: def.walkable };
  }
  return undefined;
}

/** Keep the head out of the walls of one floor, except through doorways. */
function pushFromWalls(f: Project['floors'][number], p: Vec2, from: Vec2): Vec2 {
  let q = p;
  for (const wall of f.walls) {
    const pr = projectOnSegment(q, wall.a, wall.b);
    const min = wall.thickness / 2 + RADIUS;
    if (pr.distance >= min) continue;
    const along = pr.t * wallLength(wall);
    const throughDoor = f.openings.some((o) => o.wallId === wall.id && o.kind === 'door' && Math.abs(o.offset - along) < o.width / 2 - 0.25);
    if (throughDoor) continue;
    // Exactly on the centre line: push back towards the side we came from.
    let away = sub(q, pr.point);
    if (Math.hypot(away.x, away.y) < 1e-6) away = sub(from, projectOnSegment(from, wall.a, wall.b).point);
    const l = Math.hypot(away.x, away.y);
    if (l < 1e-6) continue;
    q = add(pr.point, mul(away, min / l));
  }
  return q;
}

function pushOut(project: Project, floor: number, p: Vec2, lookup: Lookup, from: Vec2): Vec2 {
  const f = project.floors[floor];
  let q = p;
  for (let pass = 0; pass < 2; pass++) {
    q = pushFromWalls(f, q, from);
    for (const item of f.items) {
      const def = lookup(item.catalogId);
      if (!def?.solid || item.elevation > 1) continue;
      const [w, , d] = sizeOf(item, def);
      const hw = w / 2 + RADIUS * 0.7;
      const hd = d / 2 + RADIUS * 0.7;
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

/** Largest change of height in one small step; more means crossing a banister. */
const MAX_RISE = 0.35;

function move(project: Project, w: Walker, to: Vec2, lookup: Lookup): Walker {
  if (w.stair) {
    const base = project.floors.findIndex((f) => f.stairs.some((s) => s.id === w.stair));
    const stair = project.floors[base]?.stairs.find((s) => s.id === w.stair);
    if (!stair) return { x: to.x, y: to.y, floor: w.floor };
    const h = stairHeightAt(stair, w) ?? 0;
    // Walls beside the stair still stop the camera, on the floor below and, once the head is up there, the floor above.
    let kept = pushFromWalls(project.floors[base], to, w);
    if (h + EYE > STOREY && project.floors[base + 1]) kept = pushFromWalls(project.floors[base + 1], kept, w);
    const next = stairHeightAt(stair, kept);
    if (next !== null) return Math.abs(next - h) > MAX_RISE ? w : { ...w, x: kept.x, y: kept.y };
    if (h > STOREY - STEP_ON && project.floors[base + 1] && arrives(stair, w, to)) return { x: to.x, y: to.y, floor: base + 1 };
    if (h < STEP_ON && !pointInPolygon(toLocal(stair, to), stairLayout(stair).outline)) return { x: to.x, y: to.y, floor: base };
    // The banisters stop you stepping off the side.
    return w;
  }
  for (const [base, fromTop] of [[w.floor, false], [w.floor - 1, true]] as const) {
    if (!project.floors[base] || !project.floors[base + 1]) continue;
    for (const stair of project.floors[base].stairs) {
      const h = stairHeightAt(stair, to);
      if (h === null) continue;
      const entry = fromTop ? h > STOREY - STEP_ON && arrives(stair, w, to) : h < STEP_ON;
      return entry ? { x: to.x, y: to.y, floor: w.floor, stair: stair.id } : w;
    }
  }
  const p = pushOut(project, w.floor, to, lookup, w);
  if (w.floor > 0 && !roomAt(findRooms(project.floors[w.floor].walls), p) && !deckAt(project.floors[w.floor], p, lookup)) return w;
  return { x: p.x, y: p.y, floor: w.floor };
}

/** Does this step cross the edge where the stair meets the floor above? */
function arrives(stair: Stair, from: Vec2, to: Vec2) {
  const [a, b] = arrivalEdge(stair);
  const hit = lineIntersect(from, sub(to, from), a, sub(b, a));
  return !!hit && hit.t >= -1e-6 && hit.t <= 1 + 1e-6 && hit.u >= -0.02 && hit.u <= 1.02;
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

export function walkerHeight(project: Project, w: Walker, terrain: Terrain, lookup: Lookup = () => undefined) {
  if (w.stair) {
    const base = project.floors.findIndex((f) => f.stairs.some((s) => s.id === w.stair));
    const stair = project.floors[base]?.stairs.find((s) => s.id === w.stair);
    if (stair) return floorElevation(base) + (stairHeightAt(stair, w) ?? 0);
  }
  if (w.floor === 0 && !roomAt(findRooms(project.floors[0].walls), w)) {
    const deck = deckAt(project.floors[0], w, lookup);
    // Outdoor things stand on the ground at their centre, like ItemView draws them.
    if (deck) return Math.max(terrainHeight(terrain, w), terrainHeight(terrain, deck.item) + deck.item.elevation + deck.top);
    // Beyond the plot the land has its own shape, and water comes up to the chest.
    const base = -project.houseLevel;
    const { water } = placeOf(project.surroundings);
    const land = landHeight(terrain, w, base, project.surroundings);
    return outside(terrain, w) > 2 && water ? Math.max(land, base + water.level - 1.1) : land;
  }
  return floorElevation(w.floor);
}
