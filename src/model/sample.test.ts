import { describe, expect, it } from 'vitest';
import { itemDef } from '../catalog/catalog';
import { cross, rectCorners, sub } from './geometry';
import { parseProject } from './project';
import { findRooms } from './rooms';
import { sampleProject } from './sample';
import { stairHeightAt, stairLayout, stairProblem, stairRails } from './stairs';
import { walk, type Walker } from './walk';
import type { Vec2 } from './types';
import { pointInPolygon, projectOnSegment } from './geometry';

const pointIn = (poly: Vec2[], p: Vec2) => pointInPolygon(p, poly);

const crosses = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) =>
  cross(sub(b, a), sub(c, a)) * cross(sub(b, a), sub(d, a)) < 0 && cross(sub(d, c), sub(a, c)) * cross(sub(d, c), sub(b, c)) < 0;

describe('sample house', () => {
  const project = sampleProject();

  it('is a valid two-storey project with enclosed rooms', () => {
    expect(parseProject(JSON.stringify(project)).floors).toHaveLength(2);
    expect(findRooms(project.floors[0].walls)).toHaveLength(4);
    expect(findRooms(project.floors[1].walls)).toHaveLength(5);
  });

  it('has no furniture poking through a wall', () => {
    const bad = project.floors.flatMap((f, i) =>
      f.items.filter((item) => {
        const def = itemDef(item.catalogId)!;
        if (def.mount === 'wall') return false;
        const c = rectCorners(item, def.size[0] - 0.04, def.size[2] - 0.04, item.rot);
        return f.walls.some((w) => c.some((p, k) => crosses(p, c[(k + 1) % 4], w.a, w.b)));
      }).map((item) => `floor ${i}: ${item.catalogId} at ${item.x},${item.y}`),
    );
    expect(bad).toEqual([]);
  });

  it('has a staircase that fits', () => {
    const [ground, upper] = project.floors;
    expect(stairProblem(ground, upper, ground.stairs[0])).toBeNull();
  });

  it('lets a walker reach every room on every floor from the front door', () => {
    // Flood fill over walker positions, stepping a quarter metre at a time.
    const key = (w: Walker) => `${w.floor}:${w.stair}:${Math.round(w.x * 4)}:${Math.round(w.y * 4)}`;
    const seen = new Map<string, Walker>();
    const queue = [walk(project, { x: 2.3, y: 6, floor: 0 }, { x: 0, y: 0 }, itemDef)];
    seen.set(key(queue[0]), queue[0]);
    while (queue.length) {
      const w = queue.pop()!;
      for (const d of [{ x: 0.25, y: 0 }, { x: -0.25, y: 0 }, { x: 0, y: 0.25 }, { x: 0, y: -0.25 }]) {
        const n = walk(project, w, d, itemDef);
        if (Math.abs(n.x) > 9 || Math.abs(n.y) > 9 || seen.has(key(n))) continue;
        seen.set(key(n), n);
        queue.push(n);
      }
    }
    const visited = [...seen.values()];
    const missing = project.floors.flatMap((f, i) =>
      findRooms(f.walls)
        .filter((r) => !visited.some((w) => w.floor === i && pointIn(r.polygon, w)))
        .map((r) => `floor ${i} room at ${r.inner.x.toFixed(1)},${r.inner.y.toFixed(1)}`),
    );
    expect(missing).toEqual([]);
  });

  it('keeps the staircase clear', () => {
    const [ground] = project.floors;
    const blocked = ground.items.filter((i) => itemDef(i.catalogId)!.solid && stairHeightAt(ground.stairs[0], i) !== null);
    expect(blocked).toEqual([]);
  });

  it('lets a walker in through the front door but not through a wall', () => {
    const door = walk(project, { x: 2.3, y: 5, floor: 0 }, { x: 0, y: -2 }, itemDef);
    expect(door.y).toBeLessThan(3.5);
    const wall = walk(project, { x: -2, y: 5, floor: 0 }, { x: 0, y: -2 }, itemDef);
    expect(wall.y).toBeGreaterThan(4.2);
  });

  it('lets a walker climb the stairs to the first floor', () => {
    const up = walk(project, { x: 0.435, y: -3.55, floor: 0 }, { x: 0, y: 5.2 }, itemDef);
    expect(up.floor).toBe(1);
    const down = walk(project, up, { x: 0, y: -5.2 }, itemDef);
    expect(down.floor).toBe(0);
  });

  it('lets a walker out onto the balcony but not over its railing', () => {
    const out = walk(project, { x: -3.2, y: 3, floor: 1 }, { x: 0, y: 1.9 }, itemDef);
    expect(out.floor).toBe(1);
    expect(out.y).toBeGreaterThan(4.6);
    const edge = walk(project, out, { x: 0, y: 3 }, itemDef);
    expect(edge.y).toBeLessThan(5.6);
    expect(edge.y).toBeGreaterThan(5.3);
    // Beside the balcony the wall still stops you.
    const wall = walk(project, { x: -0.5, y: 3, floor: 1 }, { x: 0, y: 2 }, itemDef);
    expect(wall.y).toBeLessThan(4);
  });
});

describe('walking camera', () => {
  const project = sampleProject();
  const clearance = (p: Vec2, floor: number) => Math.min(...project.floors[floor].walls.map((w) => projectOnSegment(p, w.a, w.b).distance - w.thickness / 2));

  it('keeps the head out of the wall beside the stairs', () => {
    const [ground] = project.floors;
    const s = ground.stairs[0];
    // Climb half way, then push sideways into the partition the stair runs along.
    let w = walk(project, { x: s.x, y: -3.55, floor: 0 }, { x: 0, y: 2.5 }, itemDef);
    expect(w.stair).toBe(s.id);
    w = walk(project, w, { x: 1, y: 0 }, itemDef);
    expect(clearance(w, 0)).toBeGreaterThan(0.2);
    w = walk(project, w, { x: 0, y: 1.8 }, itemDef);
    w = walk(project, w, { x: 1, y: 0 }, itemDef);
    expect(clearance(w, 1)).toBeGreaterThan(0.2);
  });

  it('keeps the head away from door jambs', () => {
    // Walk at the front door off-centre and diagonally.
    let w = walk(project, { x: 2.3, y: 5, floor: 0 }, { x: 0, y: 0 }, itemDef);
    for (let i = 0; i < 40; i++) w = walk(project, w, { x: i % 2 ? 0.05 : -0.05, y: -0.06 }, itemDef);
    const door = project.floors[0].walls.find((x) => x.a.y === 4 && x.b.y === 4 && Math.min(x.a.x, x.b.x) < 2.3 && Math.max(x.a.x, x.b.x) > 2.3)!;
    expect(door).toBeTruthy();
    for (let i = 0; i < 30; i++) {
      w = walk(project, w, { x: 0.1, y: 0 }, itemDef);
      const pr = projectOnSegment(w, door.a, door.b);
      if (pr.distance < door.thickness / 2) expect(Math.abs(w.x - 2.3)).toBeLessThan(0.55 - 0.18);
    }
  });
});

describe('stair railings', () => {
  const project = sampleProject();
  const [ground] = project.floors;
  const stair = ground.stairs[0];

  it('leaves out the rail on the side that runs along a wall', () => {
    // Climbing towards +y (world +z), the partition at x = 1 is on your left.
    expect(stairRails(ground, stair)).toEqual({ left: false, right: true, top: true });
  });

  it('follows explicit choices', () => {
    expect(stairRails(ground, { ...stair, rails: { left: true, top: false } })).toEqual({ left: true, right: true, top: false });
  });

  it('swaps sides when a stair is mirrored', () => {
    const layout = stairLayout({ ...stair, shape: 'l', mirror: true });
    expect(layout.sides).toEqual(['left', 'right']);
  });
});
