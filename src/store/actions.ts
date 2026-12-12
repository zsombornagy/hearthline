/** Editing commands on the selection and the tools, shared by the panels, the keyboard and the pointer. */
import { itemDef, lowestElevation } from '../catalog/catalog';
import { uid } from '../model/id';
import { updateById, withoutId } from '../model/lists';
import { lookOf } from '../model/looks';
import { quarterTurn, snapStair, stairProblem } from '../model/stairs';
import { floorAbove, setFloor } from '../model/storeys';
import { MAX_FLOORS, type Floor, type Item, type ItemLook, type Stair } from '../model/types';
import { removeWall } from '../model/walls';
import { useGhost } from '../scene/ghost';
import { useStore, type Selection } from './store';

const st = () => useStore.getState();

/** The floor without the selected thing. Rooms and roofs are not on a floor. */
export function without(floor: Floor, s: Selection): Floor {
  if (s.kind === 'wall') return removeWall(floor, s.id);
  if (s.kind === 'opening') return { ...floor, openings: withoutId(floor.openings, s.id) };
  if (s.kind === 'item') return { ...floor, items: withoutId(floor.items, s.id) };
  if (s.kind === 'stair') return { ...floor, stairs: withoutId(floor.stairs, s.id) };
  return floor;
}

export function remove(s: Selection) {
  if (s.kind === 'room') return;
  if (s.kind === 'roof') st().commit((p) => ({ ...p, roofs: withoutId(p.roofs, s.id) }));
  else st().commitFloor((f) => without(f, s));
  st().select(null);
}

/** Turn the selection by `delta` radians; a door swaps its hinge side instead. */
export function rotateSelection(delta: number) {
  const { selection: s, commit, commitFloor } = st();
  if (!s) return;
  const turn = (x: { rot: number }) => ({ rot: x.rot + delta });
  if (s.kind === 'item') commitFloor((f) => ({ ...f, items: updateById(f.items, s.id, (i) => ({ ...i, ...turn(i) })) }));
  if (s.kind === 'stair') changeStair(s.id, (x) => ({ rot: quarterTurn(x.rot, Math.sign(delta)) }));
  if (s.kind === 'roof') commit((p) => ({ ...p, roofs: updateById(p.roofs, s.id, (r) => ({ ...r, ...turn(r) })) }));
  if (s.kind === 'opening') commitFloor((f) => ({ ...f, openings: updateById(f.openings, s.id, (o) => ({ ...o, flip: !o.flip })) }));
}

export function duplicateSelection() {
  const item = selectedItem();
  if (!item || !itemDef(item.catalogId)) return;
  const copy = { ...item, id: uid('i'), x: item.x + 0.4, y: item.y + 0.4 };
  st().commitFloor((f) => ({ ...f, items: [...f.items, copy] }));
  st().select({ kind: 'item', id: copy.id });
}

/** Build a staircase on the active floor, creating the storey above if needed. */
export function addStair(stair: Stair) {
  const { project, floorIndex, commit, set } = st();
  if (floorIndex + 1 >= MAX_FLOORS) return set({ message: 'No room for another floor above this one.' });
  const upper = floorAbove(project, floorIndex);
  const problem = stairProblem(project.floors[floorIndex], upper, stair);
  if (problem) return set({ message: problem });
  const built = { ...stair, id: uid('s') };
  commit((p) => setFloor(setFloor(p, floorIndex, { ...p.floors[floorIndex], stairs: [...p.floors[floorIndex].stairs, built] }), floorIndex + 1, upper));
  set({ message: '' });
  st().setTool({ type: 'select' });
  st().select({ kind: 'stair', id: built.id });
}

/**
 * Edit a staircase on the active floor. A change that would make a fitting stair
 * stop fitting is nudged against nearby walls, and refused if that is not enough.
 * With `live`, the caller has already taken an undo checkpoint.
 */
export function changeStair(id: string, change: (s: Stair) => Partial<Stair>, live = false) {
  const { project, floorIndex, commitFloor, mutateFloor, set } = st();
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
  (live ? mutateFloor : commitFloor)((f) => ({ ...f, stairs: updateById(f.stairs, id, next) }));
}

// ── Furniture ─────────────────────────────────────────────────────────────

let clipboard: { catalogId: string; variant: number; look?: ItemLook } | null = null;

function selectedItem(): Item | undefined {
  const { selection, project, floorIndex } = st();
  return selection?.kind === 'item' ? project.floors[floorIndex].items.find((i) => i.id === selection.id) : undefined;
}

const changeItem = (id: string, change: Partial<Item>) => st().commitFloor((f) => ({ ...f, items: updateById(f.items, id, change) }));

/** Remember the selected furniture so it can be pasted; `cut` also removes it. */
export function copySelection(cut = false) {
  const item = selectedItem();
  if (!item) return st().set({ message: 'Select a piece of furniture first.' });
  clipboard = { catalogId: item.catalogId, variant: item.variant, look: lookOf(item) };
  if (cut) remove({ kind: 'item', id: item.id });
}

/** Pasting picks the copied piece up, ready to put down wherever you click. */
export function pasteClipboard() {
  if (clipboard) st().setTool({ type: 'item', ...clipboard });
}

export const MAX_ELEVATION = 2.7;

export function nudgeElevation(delta: number) {
  const item = selectedItem();
  if (!item) return;
  const def = itemDef(item.catalogId);
  const elevation = Math.min(MAX_ELEVATION, Math.max(def ? lowestElevation(def) : 0, Math.round((item.elevation + delta) * 100) / 100));
  if (elevation !== item.elevation) changeItem(item.id, { elevation });
}

/** Another ready-made colour for the piece about to be placed; a copied one keeps the colours of its parts. */
export function pickVariant(variant: number) {
  const { tool, setTool } = st();
  if (tool.type === 'item') setTool({ ...tool, variant, look: tool.look && { ...tool.look, color: undefined } });
}

/** Next or previous colour of the selected piece, or of the one about to be placed. */
export function cycleVariant(direction: number) {
  const { tool } = st();
  const item = selectedItem();
  const current = item ?? (tool.type === 'item' ? tool : undefined);
  const def = current && itemDef(current.catalogId);
  if (!current || !def) return;
  const n = def.variants.length;
  const variant = (((current.variant + direction) % n) + n) % n;
  if (item) changeItem(item.id, { variant, color: undefined });
  else pickVariant(variant);
}

// ── Keyboard turns and sizes ──────────────────────────────────────────────

/** Quarter turns for stairs and roofs, eighth turns for everything else. */
export function turn(direction: number) {
  const s = st();
  if (s.selection) return rotateSelection(direction * (s.selection.kind === 'roof' ? Math.PI / 2 : Math.PI / 4));
  useGhost.setState((g) => ({ rotation: s.tool.type === 'stair' ? quarterTurn(g.rotation, direction) : g.rotation + (direction * Math.PI) / 4 }));
}

const step = (value: number, direction: number, by: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round((value + direction * by) * 100) / 100));

/** [ and ]: stair width, or the size of the garden brush. */
export function resize(direction: number) {
  const s = st();
  const width = (w: number) => step(w, direction, 0.05, 0.8, 1.8);
  if (s.selection?.kind === 'stair') changeStair(s.selection.id, (x) => ({ width: width(x.width) }));
  else if (s.tool.type === 'stair') useGhost.setState((g) => ({ stair: { ...g.stair, width: width(g.stair.width) } }));
  else if (s.tool.type === 'terrain') s.set({ brush: { ...s.brush, radius: step(s.brush.radius, direction, 0.25, 0.5, 8) } });
}
