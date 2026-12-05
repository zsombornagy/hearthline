import { describe, expect, it } from 'vitest';
import { itemDef } from '../catalog/catalog';
import { cross, rectCorners, sub } from './geometry';
import { parseProject } from './project';
import { findRooms } from './rooms';
import { sampleProject } from './sample';
import { stairHeightAt } from './stairs';
import { walk } from './walk';
import type { Vec2 } from './types';

const crosses = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) =>
  cross(sub(b, a), sub(c, a)) * cross(sub(b, a), sub(d, a)) < 0 && cross(sub(d, c), sub(a, c)) * cross(sub(d, c), sub(b, c)) < 0;

describe('sample house', () => {
  const project = sampleProject();

  it('is a valid two-storey project with enclosed rooms', () => {
    expect(parseProject(JSON.stringify(project)).floors).toHaveLength(2);
    expect(findRooms(project.floors[0].walls)).toHaveLength(4);
    expect(findRooms(project.floors[1].walls)).toHaveLength(3);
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
    const up = walk(project, { x: 0.38, y: 1.2, floor: 0 }, { x: 0, y: -5.2 }, itemDef);
    expect(up.floor).toBe(1);
    const down = walk(project, up, { x: 0, y: 5.2 }, itemDef);
    expect(down.floor).toBe(0);
  });
});
