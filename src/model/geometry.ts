import type { Vec2 } from './types';

export const v = (x: number, y: number): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => v(a.x + b.x, a.y + b.y);
export const sub = (a: Vec2, b: Vec2): Vec2 => v(a.x - b.x, a.y - b.y);
export const mul = (a: Vec2, s: number): Vec2 => v(a.x * s, a.y * s);
export const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;
export const cross = (a: Vec2, b: Vec2) => a.x * b.y - a.y * b.x;
export const len = (a: Vec2) => Math.hypot(a.x, a.y);
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
export const norm = (a: Vec2): Vec2 => {
  const l = len(a);
  return l < 1e-9 ? v(0, 0) : v(a.x / l, a.y / l);
};
export const perp = (a: Vec2): Vec2 => v(-a.y, a.x);
export const lerp2 = (a: Vec2, b: Vec2, t: number): Vec2 => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
export const rotate = (p: Vec2, angle: number): Vec2 => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return v(p.x * c - p.y * s, p.x * s + p.y * c);
};
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const snap = (n: number, step: number) => Math.round(n / step) * step;
export const round3 = (n: number) => Math.round(n * 1000) / 1000;
export const roundPt = (p: Vec2): Vec2 => v(round3(p.x), round3(p.y));
export const same = (a: Vec2, b: Vec2, eps = 0.01) => dist(a, b) < eps;

/** Parameter (0–1) and distance of the closest point on segment ab to p. */
export function projectOnSegment(p: Vec2, a: Vec2, b: Vec2) {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  const t = l2 < 1e-12 ? 0 : clamp(dot(sub(p, a), ab) / l2, 0, 1);
  const point = lerp2(a, b, t);
  return { t, point, distance: dist(p, point) };
}

/** Intersection of two infinite lines p + t·d. Null when parallel. */
export function lineIntersect(p1: Vec2, d1: Vec2, p2: Vec2, d2: Vec2) {
  const den = cross(d1, d2);
  if (Math.abs(den) < 1e-9) return null;
  const t = cross(sub(p2, p1), d2) / den;
  const u = cross(sub(p2, p1), d1) / den;
  return { t, u, point: add(p1, mul(d1, t)) };
}

export function polygonArea(poly: Vec2[]) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) s += cross(poly[i], poly[(i + 1) % poly.length]);
  return s / 2;
}

export function pointInPolygon(p: Vec2, poly: Vec2[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Corners of a rectangle centred at c, in winding order. */
export function rectCorners(c: Vec2, w: number, d: number, rot: number): Vec2[] {
  return [v(-w / 2, -d / 2), v(w / 2, -d / 2), v(w / 2, d / 2), v(-w / 2, d / 2)].map((p) => add(c, rotate(p, rot)));
}

export function pointInRect(p: Vec2, c: Vec2, w: number, d: number, rot: number) {
  const q = rotate(sub(p, c), -rot);
  return Math.abs(q.x) <= w / 2 && Math.abs(q.y) <= d / 2;
}
