import { create } from 'zustand';
import { createFloor, createProject, floorName, parseProject } from '../model/project';
import type { BrushMode } from '../model/terrain';
import { MAX_FLOORS, type Floor, type Project } from '../model/types';
import { sampleProject } from '../model/sample';
import { keepFloors, outerWalls } from '../model/rooms';

export type Tool =
  | { type: 'select' }
  | { type: 'wall' }
  | { type: 'room' }
  | { type: 'opening'; style: string }
  | { type: 'item'; catalogId: string; variant: number }
  | { type: 'paint'; material: string; target: 'wall' | 'floor' }
  | { type: 'stair' }
  | { type: 'roof' }
  | { type: 'terrain' }
  | { type: 'delete' }
  | { type: 'dropper' };

export type ViewMode = 'plan' | 'orbit' | 'walk';
export type WallMode = 'up' | 'cutaway' | 'down';
export type SelectionKind = 'wall' | 'opening' | 'item' | 'stair' | 'roof' | 'room';

export interface Selection {
  kind: SelectionKind;
  id: string;
}

export interface Brush {
  mode: BrushMode;
  radius: number;
  strength: number;
  cover: number;
}

interface State {
  project: Project;
  past: Project[];
  future: Project[];
  floorIndex: number;
  view: ViewMode;
  wallMode: WallMode;
  exterior: boolean;
  quality: 'high' | 'low';
  grid: boolean;
  snapping: boolean;
  help: boolean;
  tool: Tool;
  selection: Selection | null;
  brush: Brush;
  message: string;
  /** Apply a change as one undoable step. */
  commit: (fn: (p: Project) => Project) => void;
  /** Remember the current project before a drag; follow with `mutate`. */
  checkpoint: () => void;
  mutate: (fn: (p: Project) => Project) => void;
  commitFloor: (fn: (f: Floor) => Floor) => void;
  mutateFloor: (fn: (f: Floor) => Floor) => void;
  undo: () => void;
  redo: () => void;
  load: (p: Project) => void;
  newProject: () => void;
  setTool: (t: Tool) => void;
  select: (s: Selection | null) => void;
  setFloor: (i: number) => void;
  addFloor: () => void;
  removeTopFloor: () => void;
  setView: (v: ViewMode) => void;
  set: (patch: Partial<Pick<State, 'wallMode' | 'exterior' | 'quality' | 'brush' | 'message' | 'grid' | 'snapping' | 'help'>>) => void;
}

const SAVE_KEY = 'hearthline.project.v1';
const QUALITY_KEY = 'hearthline.quality';
const savedQuality = (): 'high' | 'low' => (globalThis.localStorage?.getItem(QUALITY_KEY) === 'low' ? 'low' : 'high');
const HISTORY = 80;

function initialProject(): Project {
  try {
    const saved = globalThis.localStorage?.getItem(SAVE_KEY);
    if (saved) return parseProject(saved);
  } catch {
    // A missing or unreadable autosave falls back to the sample house.
  }
  return sampleProject();
}

export const onFloor = (index: number, fn: (f: Floor) => Floor) => (p: Project): Project => {
  const before = p.floors[index];
  if (!before) return p;
  let after = fn(before);
  if (after.walls !== before.walls && after.roomStyles === before.roomStyles) after = keepFloors(before, after);
  return after === before ? p : { ...p, floors: p.floors.map((f, i) => (i === index ? after : f)) };
};

const clampFloor = (i: number, p: Project) => Math.max(0, Math.min(i, p.floors.length - 1));

export const useStore = create<State>((set, get) => ({
  project: initialProject(),
  past: [],
  future: [],
  floorIndex: 0,
  view: 'orbit',
  wallMode: 'cutaway',
  exterior: true,
  quality: savedQuality(),
  grid: false,
  snapping: true,
  help: false,
  tool: { type: 'select' },
  selection: null,
  brush: { mode: 'raise', radius: 3, strength: 0.08, cover: 2 },
  message: '',

  commit: (fn) =>
    set((s) => {
      const project = fn(s.project);
      if (project === s.project) return s;
      return { project, past: [...s.past.slice(1 - HISTORY), s.project], future: [] };
    }),
  checkpoint: () => set((s) => ({ past: [...s.past.slice(1 - HISTORY), s.project], future: [] })),
  mutate: (fn) => set((s) => ({ project: fn(s.project) })),
  commitFloor: (fn) => get().commit(onFloor(get().floorIndex, fn)),
  mutateFloor: (fn) => get().mutate(onFloor(get().floorIndex, fn)),

  undo: () =>
    set((s) => {
      const project = s.past.at(-1);
      if (!project) return s;
      return { project, past: s.past.slice(0, -1), future: [s.project, ...s.future], selection: null, floorIndex: clampFloor(s.floorIndex, project) };
    }),
  redo: () =>
    set((s) => {
      const [project, ...future] = s.future;
      if (!project) return s;
      return { project, future, past: [...s.past, s.project], selection: null, floorIndex: clampFloor(s.floorIndex, project) };
    }),
  load: (project) => {
    get().commit(() => project);
    set({ floorIndex: 0, selection: null, tool: { type: 'select' } });
  },
  newProject: () => get().load(createProject()),

  setTool: (tool) =>
    set((s) => ({
      tool,
      selection: tool.type === 'select' ? s.selection : null,
      view: s.view === 'walk' ? 'orbit' : s.view,
      // Building happens on the active floor, so hide what is above it.
      exterior: tool.type === 'select' || tool.type === 'terrain' || tool.type === 'roof' ? s.exterior : false,
    })),
  select: (selection) => set({ selection }),
  setFloor: (i) => set((s) => ({ floorIndex: clampFloor(i, s.project), selection: null, exterior: false })),
  addFloor: () => {
    const { project, commit } = get();
    const n = project.floors.length;
    if (n >= MAX_FLOORS) return;
    commit((p) => ({
      ...p,
      // A new storey starts with the outer walls of the one below, so it has a floor.
      floors: [...p.floors, { ...createFloor(n), walls: outerWalls(p.floors[n - 1]) }],
      // Roofs that sat on the old top floor move up with the new storey.
      roofs: p.roofs.map((r) => (r.floorIndex === n - 1 ? { ...r, floorIndex: n } : r)),
    }));
    set({ floorIndex: n, exterior: false, selection: null });
  },
  removeTopFloor: () => {
    const { project, commit, floorIndex } = get();
    const n = project.floors.length;
    if (n < 2) return;
    commit((p) => ({
      ...p,
      floors: p.floors.slice(0, -1).map((f, i) => ({ ...f, name: floorName(i), stairs: i === n - 2 ? [] : f.stairs })),
      roofs: p.roofs.map((r) => ({ ...r, floorIndex: Math.min(r.floorIndex, n - 2) })),
    }));
    set({ floorIndex: Math.min(floorIndex, n - 2), selection: null });
  },
  setView: (view) =>
    set(view === 'walk' ? { view, tool: { type: 'select' }, selection: null } : view === 'plan' ? { view, exterior: false } : { view }),
  set: (patch) => {
    // The rendering quality is a preference of this browser, not part of the house.
    if (patch.quality) globalThis.localStorage?.setItem(QUALITY_KEY, patch.quality);
    set(patch);
  },
}));

let timer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((s, prev) => {
  if (s.project === prev.project) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      globalThis.localStorage?.setItem(SAVE_KEY, JSON.stringify(useStore.getState().project));
    } catch {
      useStore.setState({ message: 'Autosave failed: browser storage is unavailable or full.' });
    }
  }, 600);
});
