import { itemDef } from '../catalog/catalog';
import { uid } from '../model/id';
import { createFloor } from '../model/project';
import { outerWalls } from '../model/rooms';
import { quarterTurn, snapStair, stairProblem } from '../model/stairs';
import { MAX_FLOORS, type Floor, type Project, type Stair } from '../model/types';
import { removeWall } from '../model/walls';
import { useStore, type Selection } from './store';

export function without(floor: Floor, s: Selection): Floor {
  if (s.kind === 'wall') return removeWall(floor, s.id);
  if (s.kind === 'opening') return { ...floor, openings: floor.openings.filter((o) => o.id !== s.id) };
  if (s.kind === 'item') return { ...floor, items: floor.items.filter((i) => i.id !== s.id) };
  if (s.kind === 'stair') return { ...floor, stairs: floor.stairs.filter((x) => x.id !== s.id) };
  return floor;
}

export function remove(s: Selection) {
  const st = useStore.getState();
  if (s.kind === 'room') return;
  if (s.kind === 'roof') st.commit((p) => ({ ...p, roofs: p.roofs.filter((r) => r.id !== s.id) }));
  else st.commitFloor((f) => without(f, s));
  st.select(null);
}

export function rotateSelection(delta: number) {
  const { selection: s, commit, commitFloor } = useStore.getState();
  if (!s) return;
  const turn = <T extends { id: string; rot: number }>(list: T[]) => list.map((x) => (x.id === s.id ? { ...x, rot: x.rot + delta } : x));
  if (s.kind === 'item') commitFloor((f) => ({ ...f, items: turn(f.items) }));
  if (s.kind === 'stair') changeStair(s.id, (x) => ({ rot: quarterTurn(x.rot, Math.sign(delta)) }));
  if (s.kind === 'roof') commit((p: Project) => ({ ...p, roofs: turn(p.roofs) }));
  if (s.kind === 'opening') commitFloor((f) => ({ ...f, openings: f.openings.map((o) => (o.id === s.id ? { ...o, flip: !o.flip } : o)) }));
}

export function duplicateSelection() {
  const { selection: s, project, floorIndex, commitFloor, select } = useStore.getState();
  const item = project.floors[floorIndex]?.items.find((i) => i.id === s?.id);
  if (!item || !itemDef(item.catalogId)) return;
  const copy = { ...item, id: uid('i'), x: item.x + 0.4, y: item.y + 0.4 };
  commitFloor((f) => ({ ...f, items: [...f.items, copy] }));
  select({ kind: 'item', id: copy.id });
}

/** The floor a stair on `index` leads to, as it will be once the stair is built. */
export function floorAbove(project: Project, index: number): Floor {
  const upper = project.floors[index + 1] ?? createFloor(index + 1);
  return upper.walls.length ? upper : { ...upper, walls: outerWalls(project.floors[index]) };
}

/** Build a staircase on the active floor, creating the storey above if needed. */
export function addStair(stair: Stair) {
  const { project, floorIndex, commit, set } = useStore.getState();
  if (floorIndex + 1 >= MAX_FLOORS) return set({ message: 'No room for another floor above this one.' });
  const upper = floorAbove(project, floorIndex);
  const problem = stairProblem(project.floors[floorIndex], upper, stair);
  if (problem) return set({ message: problem });
  const built = { ...stair, id: uid('s') };
  commit((p) => {
    const floors = p.floors.map((f, i) => (i === floorIndex ? { ...f, stairs: [...f.stairs, built] } : i === floorIndex + 1 ? upper : f));
    if (floorIndex + 1 < p.floors.length) return { ...p, floors };
    return { ...p, floors: [...floors, upper], roofs: p.roofs.map((r) => (r.floorIndex === floorIndex ? { ...r, floorIndex: floorIndex + 1 } : r)) };
  });
  set({ message: '' });
  useStore.getState().setTool({ type: 'select' });
  useStore.getState().select({ kind: 'stair', id: built.id });
}

/**
 * Edit a staircase on the active floor. A change that would make a fitting stair
 * stop fitting is nudged against nearby walls, and refused if that is not enough.
 * With `live`, the caller has already taken an undo checkpoint.
 */
export function changeStair(id: string, change: (s: Stair) => Partial<Stair>, live = false) {
  const { project, floorIndex, commitFloor, mutateFloor, set } = useStore.getState();
  const floor = project.floors[floorIndex];
  const old = floor.stairs.find((x) => x.id === id);
  if (!old) return;
  const upper = floorAbove(project, floorIndex);
  let next = { ...old, ...change(old) };
  const problem = stairProblem(floor, upper, next);
  if (problem && !stairProblem(floor, upper, old)) {
    next = snapStair(floor, next, 0.8);
    if (stairProblem(floor, upper, next)) return set({ message: `Not changed. ${problem}` });
  }
  set({ message: '' });
  (live ? mutateFloor : commitFloor)((f) => ({ ...f, stairs: f.stairs.map((x) => (x.id === id ? next : x)) }));
}
