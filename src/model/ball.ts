/**
 * A ball you can kick in walk mode: it rolls, slows down, bounces off walls
 * and furniture, goes through doorways and can be scored in a goal.
 */
import { projectOnSegment, rotate, sub } from './geometry';
import type { Opening, Vec2, Wall } from './types';
import { wallLength } from './walls';

export const BALL_R = 0.11;
/** The walker's radius, as in walk.ts. */
const FOOT = 0.25;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** A box seen from above: centre, turn and half sizes. */
export interface Box {
  x: number;
  y: number;
  rot: number;
  hw: number;
  hd: number;
}

export interface Pitch {
  walls: Wall[];
  openings: Opening[];
  /** Furniture the ball bounces off. */
  solids: Box[];
  /** Goals, open towards their +y side. */
  goals: Box[];
  /** Half the size of the plot, outdoors; the ball stays on it. */
  bounds?: number;
}

const BOUNCE = 0.55;

/** Reflect the part of v going into the surface with normal n. */
function bounce(b: Ball, n: Vec2, keep = BOUNCE) {
  const into = b.vx * n.x + b.vy * n.y;
  if (into >= 0) return;
  b.vx -= (1 + keep) * into * n.x;
  b.vy -= (1 + keep) * into * n.y;
}

const local = (box: Box, p: Vec2) => rotate(sub(p, box), -box.rot);
const world = (box: Box, l: Vec2) => {
  const r = rotate(l, box.rot);
  return { x: box.x + r.x, y: box.y + r.y };
};

/**
 * Kick the ball if the walker, moving at `velocity` (m/s), has run into it.
 * Returns whether it was kicked.
 */
export function kick(b: Ball, walker: Vec2, velocity: Vec2): boolean {
  const to = sub(b, walker);
  const d = Math.hypot(to.x, to.y);
  const speed = Math.hypot(velocity.x, velocity.y);
  if (d > FOOT + BALL_R + 0.03 || speed < 0.3 || to.x * velocity.x + to.y * velocity.y <= 0) return false;
  const away = d < 1e-6 ? { x: velocity.x / speed, y: velocity.y / speed } : { x: to.x / d, y: to.y / d };
  // Mostly where you were going, a little off the side of your foot.
  const dir = { x: away.x * 0.4 + (velocity.x / speed) * 0.6, y: away.y * 0.4 + (velocity.y / speed) * 0.6 };
  const l = Math.hypot(dir.x, dir.y);
  const power = 1.8 + speed * 1.9;
  b.vx = (dir.x / l) * power;
  b.vy = (dir.y / l) * power;
  // Out of the walker's way, so one touch is one kick.
  b.x = walker.x + away.x * (FOOT + BALL_R + 0.04);
  b.y = walker.y + away.y * (FOOT + BALL_R + 0.04);
  return true;
}

export const moving = (b: Ball) => b.vx !== 0 || b.vy !== 0;

/** Move the ball on by dt seconds. Returns true when it has just gone into a goal. */
export function roll(b: Ball, dt: number, pitch: Pitch): boolean {
  if (!moving(b)) return false;
  const before = { x: b.x, y: b.y };
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // Rolling resistance and a little drag.
  const speed = Math.hypot(b.vx, b.vy);
  const slower = Math.max(0, speed - 0.6 * dt) * Math.exp(-0.5 * dt);
  if (slower < 0.05) {
    b.vx = b.vy = 0;
  } else {
    b.vx *= slower / speed;
    b.vy *= slower / speed;
  }

  for (const wall of pitch.walls) {
    const pr = projectOnSegment(b, wall.a, wall.b);
    const min = wall.thickness / 2 + BALL_R;
    if (pr.distance >= min) continue;
    const along = pr.t * wallLength(wall);
    if (pitch.openings.some((o) => o.wallId === wall.id && o.kind === 'door' && Math.abs(o.offset - along) < o.width / 2 - BALL_R)) continue;
    let n = sub(b, pr.point);
    let l = Math.hypot(n.x, n.y);
    if (l < 1e-6) {
      n = sub(before, pr.point);
      l = Math.hypot(n.x, n.y) || 1;
    }
    n = { x: n.x / l, y: n.y / l };
    b.x = pr.point.x + n.x * min;
    b.y = pr.point.y + n.y * min;
    bounce(b, n);
  }

  for (const box of pitch.solids) {
    const l = local(box, b);
    const ox = box.hw + BALL_R - Math.abs(l.x);
    const oy = box.hd + BALL_R - Math.abs(l.y);
    if (ox <= 0 || oy <= 0) continue;
    const n = ox < oy ? { x: Math.sign(l.x) || 1, y: 0 } : { x: 0, y: Math.sign(l.y) || 1 };
    const out = ox < oy ? { x: n.x * (box.hw + BALL_R), y: l.y } : { x: l.x, y: n.y * (box.hd + BALL_R) };
    Object.assign(b, world(box, out));
    const v = rotate({ x: b.vx, y: b.vy }, -box.rot);
    const ball = { x: 0, y: 0, vx: v.x, vy: v.y };
    bounce(ball, n);
    const back = rotate({ x: ball.vx, y: ball.vy }, box.rot);
    b.vx = back.x;
    b.vy = back.y;
  }

  let scored = false;
  for (const goal of pitch.goals) {
    const was = local(goal, before);
    const now = local(goal, b);
    const inside = (l: Vec2) => Math.abs(l.x) < goal.hw && l.y > -goal.hd && l.y < goal.hd;
    if (!inside(now)) continue;
    if (!inside(was)) {
      // In through the mouth is a goal; through the side or the back, the net sends it back.
      if (was.y >= goal.hd - 0.02 && Math.abs(was.x) < goal.hw - BALL_R * 0.5) scored = true;
      else {
        Object.assign(b, before);
        const v = rotate({ x: b.vx, y: b.vy }, -goal.rot);
        const n = was.y <= -goal.hd ? { x: 0, y: -1 } : { x: Math.sign(was.x) || 1, y: 0 };
        const ball = { x: 0, y: 0, vx: v.x, vy: v.y };
        bounce(ball, n, 0.2);
        const back = rotate({ x: ball.vx, y: ball.vy }, goal.rot);
        b.vx = back.x;
        b.vy = back.y;
        continue;
      }
    }
    // The net catches it: it stays in and soon stops.
    const kept = { x: Math.max(-goal.hw + BALL_R, Math.min(goal.hw - BALL_R, now.x)), y: Math.max(-goal.hd + BALL_R, now.y) };
    if (kept.x !== now.x || kept.y !== now.y) Object.assign(b, world(goal, kept));
    const damp = Math.exp(-6 * dt);
    b.vx *= damp;
    b.vy *= damp;
  }

  if (pitch.bounds !== undefined) {
    const h = pitch.bounds - BALL_R;
    if (Math.abs(b.x) > h) {
      b.x = Math.sign(b.x) * h;
      bounce(b, { x: -Math.sign(b.x), y: 0 });
    }
    if (Math.abs(b.y) > h) {
      b.y = Math.sign(b.y) * h;
      bounce(b, { x: 0, y: -Math.sign(b.y) });
    }
  }
  return scored;
}
