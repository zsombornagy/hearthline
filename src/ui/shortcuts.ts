import { useEffect } from 'react';
import { openingStyle } from '../model/openings';
import { useGhost } from '../scene/ghost';
import { changeStair, copySelection, cycleVariant, duplicateSelection, nudgeElevation, pasteClipboard, remove, resize, turn } from '../store/actions';
import { walkControls } from '../scene/walkControls';
import { useStore, type Tool, type WallMode } from '../store/store';
import { closeHouses } from '../library/commands';
import { useLibrary } from '../library/session';
import { saveHouse } from './files';
import { ACTIONS, comboOf, isTyping, lookup, useKeymap, type Action } from './keymap';
import { TOOLS } from './tools';

const st = () => useStore.getState();
const WALLS: WallMode[] = ['down', 'cutaway', 'up'];

// Each tool remembers what it was last set to, so a shortcut returns to it.
const last = { door: 'interior', window: 'casement', floor: 'oak', wall: 'plasterSage' };
useStore.subscribe((s, prev) => {
  const t = s.tool;
  if (t === prev.tool) return;
  if (t.type === 'opening') last[openingStyle(t.style).kind === 'door' ? 'door' : 'window'] = t.style;
  if (t.type === 'paint') last[t.target] = t.material;
});

const tool = (type: Tool['type']) => () => st().setTool(TOOLS.find((t) => t.type === type)!.make);

const HANDLERS: Record<string, () => void> = {
  toolSelect: tool('select'),
  toolRoom: tool('room'),
  toolWall: tool('wall'),
  toolStairs: tool('stair'),
  toolRoof: tool('roof'),
  toolGarden: tool('terrain'),
  toolDemolish: tool('delete'),
  toolDropper: () => st().setTool({ type: 'dropper' }),
  toolFurnish: () => st().setTool(st().tool.type === 'item' ? st().tool : TOOLS.find((t) => t.type === 'item')!.make),
  toolDoor: () => st().setTool({ type: 'opening', style: last.door }),
  toolWindow: () => st().setTool({ type: 'opening', style: last.window }),
  toolFloor: () => st().setTool({ type: 'paint', target: 'floor', material: last.floor }),
  toolPaint: () => st().setTool({ type: 'paint', target: 'wall', material: last.wall }),

  viewPlan: () => st().setView('plan'),
  viewOrbit: () => st().setView('orbit'),
  viewWalk: () => st().setView('walk'),
  sit: () => st().view === 'walk' && walkControls.toggleSeat(),
  viewToggle: () => st().setView(st().view === 'plan' ? 'orbit' : 'plan'),
  floorUp: () => st().setFloor(st().floorIndex + 1),
  floorDown: () => st().setFloor(st().floorIndex - 1),
  wallsUp: () => stepWalls(1),
  wallsDown: () => stepWalls(-1),
  grid: () => st().set({ grid: !st().grid }),
  snap: () => st().set({ snapping: !st().snapping, message: st().snapping ? 'Snapping off. Hold Alt to snap.' : '' }),
  nightDay: () => st().mutate((p) => ({ ...p, timeOfDay: p.timeOfDay > 7 && p.timeOfDay < 19 ? 21.5 : 14 })),
  help: () => st().set({ help: !st().help }),
  stats: () => st().set({ stats: !st().stats }),

  undo: () => st().undo(),
  redo: () => st().redo(),
  copy: () => copySelection(),
  cut: () => copySelection(true),
  paste: pasteClipboard,
  duplicate: duplicateSelection,
  save: () => saveHouse(st().project, st().project.name),
  delete: () => st().selection && remove(st().selection!),
  cancel: () => {
    const s = st();
    if (useKeymap.getState().capturing) return useKeymap.getState().capture(null);
    if (s.help) return s.set({ help: false });
    if (s.view === 'walk') return s.setView('orbit');
    s.setTool({ type: 'select' });
    s.select(null);
  },

  rotateLeft: () => turn(-1),
  rotateRight: () => turn(1),
  mirror: () => {
    const s = st();
    if (s.selection?.kind === 'stair') changeStair(s.selection.id, (x) => ({ mirror: !x.mirror }));
    else if (s.tool.type === 'stair') useGhost.setState((g) => ({ stair: { ...g.stair, mirror: !g.stair.mirror } }));
  },
  raise: () => nudgeElevation(0.05),
  lower: () => nudgeElevation(-0.05),
  sizeUp: () => resize(1),
  sizeDown: () => resize(-1),
  variantNext: () => cycleVariant(1),
  variantPrev: () => cycleVariant(-1),
};

/** One step towards walls up (+1) or down (−1): down, cutaway, up, then the whole house with its roof. */
function stepWalls(direction: number) {
  const s = st();
  const now = s.exterior ? 3 : WALLS.indexOf(s.wallMode);
  const next = Math.max(0, Math.min(3, now + direction));
  s.set(next === 3 ? { exterior: true, wallMode: 'up' } : { exterior: false, wallMode: WALLS[next] });
}

/** Run a named action, as its key would. */
export const runAction = (id: string) => HANDLERS[id]?.();

export const handled = (action: Action) => action.hold || action.id in HANDLERS;
export const unhandled = ACTIONS.filter((a) => !handled(a)).map((a) => a.id);

export function useShortcuts() {
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const combo = comboOf(e);
      if (!combo) return;
      if (useLibrary.getState().dialog) {
        // The Houses window takes no shortcuts but Esc.
        if (combo === 'Escape') closeHouses();
        return;
      }
      const keymap = useKeymap.getState();
      if (keymap.capturing) {
        // The cheat sheet is waiting for a new key for one action.
        e.preventDefault();
        if (combo === 'Escape') return keymap.capture(null);
        const problem = keymap.bind(keymap.capturing, combo);
        return st().set({ message: problem ?? '' });
      }
      const id = lookup(keymap.overrides).get(combo);
      const action = ACTIONS.find((a) => a.id === id);
      if (!action) return;
      if (e.repeat && !action.repeat) return;
      const s = st();
      if (s.view === 'walk' && !action.walk) return;
      e.preventDefault();
      HANDLERS[action.id]();
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);
}
