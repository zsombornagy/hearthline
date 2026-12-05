import { itemDef } from '../catalog/catalog';
import { uid } from '../model/id';
import type { Floor, Project } from '../model/types';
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
  if (s.kind === 'stair') commitFloor((f) => ({ ...f, stairs: turn(f.stairs) }));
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
