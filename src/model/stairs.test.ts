import { describe, expect, it } from 'vitest';
import { subtractAll } from './clip';
import { add, mul, pointInPolygon, polygonArea, sub, v } from './geometry';
import { createFloor, createProject, parseProject } from './project';
import { outerWalls } from './rooms';
import { guardRuns, snapStair, STAIR_RUN, STAIR_SHAPES, stairHeightAt, stairLayout, stairOpenings, stairProblem, toWorld } from './stairs';
import { STOREY, type Floor, type Project, type Stair, type Vec2 } from './types';
import { walk, type Walker } from './walk';
import { addWall } from './walls';

const rect = (f: Floor, x0: number, y0: number, x1: number, y1: number) => {
  const c = [v(x0, y0), v(x1, y0), v(x1, y1), v(x0, y1)];
  return c.reduce((acc, p, i) => addWall(acc, p, c[(i + 1) % 4], { thickness: 0.2, matA: 'a', matB: 'b' }), f);
};
const house = () => rect(createFloor(0), -6, -6, 6, 6);
const build = (stair: Stair): Project => {
  const lower = { ...house(), stairs: [stair] };
  return { ...createProject(), floors: [lower, { ...createFloor(1), walls: outerWalls(lower) }] };
};
const none = () => undefined;
const goTo = (p: Project, w: Walker, to: Vec2) => walk(p, w, sub(to, w), none);

/** Waypoints up the middle of a stair, from just before it to just beyond it. */
function route(stair: Stair): Vec2[] {
  const l = stairLayout(stair);
  const middle = l.steps.map((s) => mul(s.poly.reduce(add, v(0, 0)), 1 / s.poly.length));
  if (stair.shape === 'spiral') middle.forEach((_, i) => (middle[i] = mul(l.steps[i].poly[2], 0.6)));
  if (stair.shape === 'u') {
    // Cross the landing squarely rather than cutting the inner corner.
    const i = l.steps.findIndex((s) => s.landing);
    middle.splice(i, 1, v(middle[i - 1].x, middle[i].y), v(middle[i + 1].x, middle[i].y));
  }
  const start = add(l.bottom.at, mul(l.bottom.dir, -0.4));
  return [start, l.bottom.at, ...middle, l.top.at, add(l.top.at, mul(l.top.dir, 0.4))].map((p) => toWorld(stair, p));
}

for (const { id: shape, name } of STAIR_SHAPES) {
  for (const mirror of [false, true]) {
    describe(`${name} stair${mirror ? ', mirrored' : ''}`, () => {
      const stair: Stair = { id: 's', x: 0.3, y: -0.2, rot: Math.PI / 2, width: 1, material: 'oak', shape, mirror };
      const project = build(stair);
      const [ground, upstairs] = project.floors;

      it('fits in an open room', () => expect(stairProblem(ground, upstairs, stair)).toBeNull());

      it('rises one riser at a time to the floor above', () => {
        const tops = stairLayout(stair).steps.map((s) => s.top);
        tops.forEach((t, i) => expect(t).toBeCloseTo((STOREY / 16) * (i + 1)));
      });

      it('can be walked up and down again', () => {
        const path = route(stair);
        let w: Walker = { ...path[0], floor: 0 };
        for (const p of path.slice(1)) w = goTo(project, w, p);
        expect(w.floor).toBe(1);
        expect(w.stair).toBeUndefined();
        expect(Math.hypot(w.x - path.at(-1)!.x, w.y - path.at(-1)!.y)).toBeLessThan(0.15);
        for (const p of [...path].reverse().slice(1)) w = goTo(project, w, p);
        expect(w.floor).toBe(0);
        expect(w.stair).toBeUndefined();
      });

      it('cuts an opening that matches its outline', () => {
        const room = [v(-6, -6), v(6, -6), v(6, 6), v(-6, 6)];
        const left = subtractAll([room], stairOpenings(stair)).reduce((s, p) => s + Math.abs(polygonArea(p)), 0);
        expect(144 - left).toBeCloseTo(Math.abs(polygonArea(stairLayout(stair).outline)), 3);
      });

      it('guards the opening but not the way off', () => {
        const runs = guardRuns(upstairs, stair);
        expect(runs.length).toBeGreaterThan(1);
        const exit = toWorld(stair, stairLayout(stair).top.at);
        expect(runs.some(([a, b]) => Math.hypot((a.x + b.x) / 2 - exit.x, (a.y + b.y) / 2 - exit.y) < 0.2)).toBe(false);
      });

      it('has steps inside its stated size', () => {
        const { size, steps } = stairLayout(stair);
        for (const p of steps.flatMap((s) => s.poly)) {
          expect(Math.abs(p.x)).toBeLessThanOrEqual(size[0] / 2 + 1e-6);
          expect(Math.abs(p.y)).toBeLessThanOrEqual(size[1] / 2 + 1e-6);
        }
        for (const s of steps) expect(pointInPolygon(mul(s.poly.reduce(add, v(0, 0)), 1 / s.poly.length), stairLayout(stair).outline)).toBe(true);
      });
    });
  }
}

describe('stair placement', () => {
  const stair: Stair = { id: 's', x: 0, y: 0, rot: 0, width: 1, material: 'oak', shape: 'u' };
  it('snaps into a corner', () => {
    const [w, d] = stairLayout(stair).size;
    const s = snapStair(house(), { ...stair, x: -5.9 + w / 2 + 0.2, y: -5.9 + d / 2 + 0.2 });
    expect(s.x).toBeCloseTo(-5.9 + w / 2 + 0.005);
    expect(s.y).toBeCloseTo(-5.9 + d / 2 + 0.005);
  });
  it('leaves no rail along a wall', () => {
    const upstairs = { ...createFloor(1), walls: house().walls };
    const flush = { ...stair, shape: 'straight' as const, x: -5.395 };
    expect(guardRuns(upstairs, flush).every(([a, b]) => (a.x + b.x) / 2 > -5.7)).toBe(true);
  });
  it('blocks walking off the side of the opening upstairs', () => {
    const straight = { ...stair, shape: 'straight' as const };
    const p = build(straight);
    const w = goTo(p, { x: 2, y: STAIR_RUN / 2 - 0.2, floor: 1 }, v(0, STAIR_RUN / 2 - 0.2));
    expect(w.floor).toBe(1);
    expect(w.stair).toBeUndefined();
    expect(stairHeightAt(straight, w)).toBeNull();
  });
  it('keeps the shape through saving and loading', () => {
    const p = build({ ...stair, mirror: true, guard: 'glass', treads: 'open' });
    expect(parseProject(JSON.stringify(p)).floors[0].stairs[0]).toEqual(p.floors[0].stairs[0]);
  });
});
