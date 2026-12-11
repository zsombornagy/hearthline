/** Dragging selected things around: furniture, stairs, roofs, openings along walls, and walls sideways. */
import { itemDef } from '../../catalog/catalog';
import { add, dot, snap, sub, v } from '../../model/geometry';
import { updateById } from '../../model/lists';
import { placeItem } from '../../model/placement';
import { snapStair, stairProblem } from '../../model/stairs';
import { floorAbove } from '../../model/storeys';
import { WALL_HEIGHT, type Floor, type Vec2 } from '../../model/types';
import { moveWallLine } from '../../model/wallDrag';
import { fitOpening, nearestWall, wallNormal } from '../../model/walls';
import { useStore } from '../../store/store';
import { activeFloor, type Pick } from './picking';

export interface Drag {
  pick: Pick;
  /** From the pointer to the dragged thing's centre, kept while dragging. */
  offset: Vec2;
  moved: boolean;
  /** For walls: where the drag started and the floor as it was then. */
  from?: Vec2;
  base?: Floor;
}

/** Start dragging what was just picked with the select tool, if it can move. */
export function startDrag(pick: Pick, at: Vec2 | null): Drag | null {
  if (!at) return null;
  const s = useStore.getState();
  const f = s.project.floors[pick.floor];
  if (pick.kind === 'wall') return { pick, offset: v(0, 0), moved: false, from: at, base: f };
  if (pick.kind === 'opening') return { pick, offset: v(0, 0), moved: false };
  const target = pick.kind === 'item' ? f.items.find((i) => i.id === pick.id) : pick.kind === 'stair' ? f.stairs.find((i) => i.id === pick.id) : pick.kind === 'roof' ? s.project.roofs.find((r) => r.id === pick.id) : null;
  return target ? { pick, offset: sub(target, at), moved: false } : null;
}

/** Move the dragged thing so it follows the pointer at `at`. */
export function dragTo(drag: Drag, at: Vec2, free: boolean) {
  const s = useStore.getState();
  const { kind, id } = drag.pick;
  const p = add(at, drag.offset);
  const grid = { x: snap(p.x, 0.05), y: snap(p.y, 0.05) };

  if (kind === 'roof') s.mutate((pr) => ({ ...pr, roofs: updateById(pr.roofs, id, grid) }));

  if (kind === 'stair') {
    const upper = floorAbove(s.project, s.floorIndex);
    s.mutateFloor((f) => {
      const old = f.stairs.find((x) => x.id === id);
      if (!old) return f;
      let next = { ...old, ...grid };
      if (!free) next = snapStair(f, next);
      // A stair that fits is never dragged somewhere it does not.
      if (stairProblem(f, upper, next) && !stairProblem(f, upper, old)) return f;
      return { ...f, stairs: updateById(f.stairs, id, next) };
    });
  }

  if (kind === 'item') {
    s.mutateFloor((f) => ({
      ...f,
      items: updateById(f.items, id, (i) => {
        const def = itemDef(i.catalogId);
        const next = def && placeItem(f, def, itemDef, p, i.rot, { free, ignoreId: id, ceiling: WALL_HEIGHT });
        // Things on walls keep the height they were given, and so does a deck sunk into the ground.
        const keep = def?.mount === 'wall' || (i.elevation < 0 && next?.elevation === 0);
        return next ? { ...i, ...next, elevation: keep ? i.elevation : next.elevation } : i;
      }),
    }));
  }

  if (kind === 'opening') {
    const near = nearestWall(activeFloor().walls, at, 0.8);
    if (!near) return;
    s.mutateFloor((f) => {
      const o = f.openings.find((x) => x.id === id);
      const offset = o && fitOpening(f, near.wall, snap(near.offset, 0.05), o.width, id);
      return offset == null ? f : { ...f, openings: updateById(f.openings, id, { wallId: near.wall.id, offset }) };
    });
  }

  if (kind === 'wall' && drag.base && drag.from) {
    // Walls slide sideways, taking the walls joined to them along.
    const base = drag.base;
    const wall = base.walls.find((w) => w.id === id);
    if (!wall) return;
    const n = wallNormal(wall);
    let offset = dot(sub(at, drag.from), n);
    if (!free) {
      // Square walls land on the grid; slanted ones move in 5 cm steps.
      const axis = Math.abs(n.x) > 0.999 ? 'x' : Math.abs(n.y) > 0.999 ? 'y' : null;
      offset = axis ? (snap(wall.a[axis] + offset * n[axis], 0.25) - wall.a[axis]) * n[axis] : snap(offset, 0.05);
    }
    s.mutateFloor((f) => {
      const next = moveWallLine(base, id, offset);
      return next === base && offset ? f : next;
    });
  }
}
