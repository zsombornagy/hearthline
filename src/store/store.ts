import { create } from 'zustand';
import { createProject } from '../model/project';
import type { BrushMode } from '../model/terrain';
import { addStorey, removeTopStorey } from '../model/storeys';
import { MAX_FLOORS, type Floor, type ItemLook, type Project } from '../model/types';
import { keepFloors } from '../model/rooms';

export type Tool =
  | { type: 'select' }
  | { type: 'wall' }
  | { type: 'room' }
  | { type: 'opening'; style: string }
  | { type: 'item'; catalogId: string; variant: number; look?: ItemLook }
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

/** A walker's place and the way they look, in walk mode. */
export interface WalkSpot {
  x: number;
  y: number;
  floor: number;
  yaw: number;
  pitch: number;
}

export interface State {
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
  /** Show the frame-rate readout. */
  stats: boolean;
  tool: Tool;
  selection: Selection | null;
  brush: Brush;
  message: string;
  /** Where walk mode was left in the open house, to carry on from there. */
  walkedTo: WalkSpot | null;
  /** Apply a change as one undoable step. */
  commit: (fn: (p: Project) => Project) => void;
  /** Remember the current project before a drag; follow with `mutate`. */
  checkpoint: () => void;
  mutate: (fn: (p: Project) => Project) => void;
  commitFloor: (fn: (f: Floor) => Floor) => void;
  mutateFloor: (fn: (f: Floor) => Floor) => void;
  undo: () => void;
  redo: () => void;
  /** Switch to another house: its own history starts empty. */
  replace: (p: Project) => void;
  setTool: (t: Tool) => void;
  select: (s: Selection | null) => void;
  /** Select a roof, showing the whole house so it can be seen. */
  selectRoof: (id: string, floorIndex?: number) => void;
  setFloor: (i: number) => void;
  addFloor: () => void;
  removeTopFloor: () => void;
  setView: (v: ViewMode) => void;
  set: (patch: Partial<Pick<State, 'wallMode' | 'exterior' | 'quality' | 'brush' | 'message' | 'grid' | 'snapping' | 'help' | 'stats' | 'walkedTo'>>) => void;
}

const QUALITY_KEY = 'hearthline.quality';
/** Whether this browser has a quality chosen, by its user or by the slow-machine check. */
export const qualityChosen = () => globalThis.localStorage?.getItem(QUALITY_KEY) != null;
const savedQuality = (): 'high' | 'low' => (globalThis.localStorage?.getItem(QUALITY_KEY) === 'low' ? 'low' : 'high');
const HISTORY = 80;

export const onFloor = (index: number, fn: (f: Floor) => Floor) => (p: Project): Project => {
  const before = p.floors[index];
  if (!before) return p;
  let after = fn(before);
  if (after.walls !== before.walls && after.roomStyles === before.roomStyles) after = keepFloors(before, after);
  return after === before ? p : { ...p, floors: p.floors.map((f, i) => (i === index ? after : f)) };
};

const clampFloor = (i: number, p: Project) => Math.max(0, Math.min(i, p.floors.length - 1));

export const useStore = create<State>((set, get) => ({
  // Replaced by the house the library opens at start, see src/library/session.ts.
  project: createProject(),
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
  stats: false,
  tool: { type: 'select' },
  selection: null,
  brush: { mode: 'raise', radius: 3, strength: 0.08, cover: 2 },
  message: '',
  walkedTo: null,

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
  replace: (project) => set({ project, past: [], future: [], floorIndex: 0, selection: null, tool: { type: 'select' }, walkedTo: null }),

  setTool: (tool) =>
    set((s) => ({
      tool,
      selection: tool.type === 'select' ? s.selection : null,
      view: s.view === 'walk' ? 'orbit' : s.view,
      // Building happens on the active floor, so hide what is above it.
      exterior: tool.type === 'select' || tool.type === 'terrain' || tool.type === 'roof' ? s.exterior : false,
    })),
  select: (selection) => set({ selection }),
  selectRoof: (id, floorIndex) => set((s) => ({ tool: { type: 'select' }, exterior: true, floorIndex: floorIndex ?? s.floorIndex, selection: { kind: 'roof', id } })),
  setFloor: (i) => set((s) => ({ floorIndex: clampFloor(i, s.project), selection: null, exterior: false })),
  addFloor: () => {
    const { project, commit } = get();
    if (project.floors.length >= MAX_FLOORS) return;
    commit(addStorey);
    set({ floorIndex: project.floors.length, exterior: false, selection: null });
  },
  removeTopFloor: () => {
    const { project, commit, floorIndex } = get();
    const n = project.floors.length;
    if (n < 2) return;
    commit(removeTopStorey);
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
