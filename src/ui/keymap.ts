/**
 * Every keyboard action, its default keys and the player's own bindings.
 *
 * Keys are stored as `KeyboardEvent.code` so that they sit in the same place on
 * QWERTY, QWERTZ and AZERTY keyboards, with optional `Ctrl+`, `Shift+` and
 * `Alt+` prefixes (Cmd counts as Ctrl). The defaults follow The Sims 4 and
 * inZOI where they agree, and conventional desktop shortcuts elsewhere.
 */
import { create } from 'zustand';

export type Group = 'Camera' | 'Walk' | 'Tools' | 'View' | 'Editing' | 'Placing';

export interface Action {
  id: string;
  label: string;
  group: Group;
  keys: string[];
  /** Held down rather than pressed, like camera movement. */
  hold?: boolean;
  /** Fires again while the key stays down. */
  repeat?: boolean;
  /** Still works in first-person walk mode. */
  walk?: boolean;
}

const a = (id: string, label: string, group: Group, keys: string[], extra: Partial<Action> = {}): Action => ({ id, label, group, keys, ...extra });

export const ACTIONS: Action[] = [
  a('camForward', 'Move forward', 'Camera', ['KeyW', 'ArrowUp'], { hold: true }),
  a('camBack', 'Move back', 'Camera', ['KeyS', 'ArrowDown'], { hold: true }),
  a('camLeft', 'Move left', 'Camera', ['KeyA', 'ArrowLeft'], { hold: true }),
  a('camRight', 'Move right', 'Camera', ['KeyD', 'ArrowRight'], { hold: true }),
  a('camDown', 'Lower the camera', 'Camera', ['KeyQ'], { hold: true }),
  a('camUp', 'Raise the camera', 'Camera', ['KeyE'], { hold: true }),

  a('sit', 'Sit or lie down on what is in front of you, or get up', 'Walk', ['Space'], { walk: true }),

  a('toolSelect', 'Select and move', 'Tools', ['KeyV']),
  a('toolRoom', 'Rectangular room', 'Tools', ['KeyR']),
  a('toolWall', 'Draw walls', 'Tools', ['KeyB']),
  a('toolDoor', 'Doors', 'Tools', ['KeyO']),
  a('toolWindow', 'Windows', 'Tools', ['KeyN']),
  a('toolFloor', 'Floor finishes', 'Tools', ['KeyF']),
  a('toolPaint', 'Wall paint', 'Tools', ['KeyP']),
  a('toolFurnish', 'Furnish', 'Tools', ['KeyM']),
  a('toolStairs', 'Stairs', 'Tools', ['KeyU']),
  a('toolRoof', 'Roof', 'Tools', ['KeyH']),
  a('toolGarden', 'Garden', 'Tools', ['KeyJ']),
  a('toolDemolish', 'Demolish', 'Tools', ['KeyK']),
  a('toolDropper', 'Eyedropper: copy a finish or item', 'Tools', ['KeyI']),

  a('viewPlan', 'Plan view', 'View', ['Digit1'], { walk: true }),
  a('viewOrbit', '3D view', 'View', ['Digit2'], { walk: true }),
  a('viewWalk', 'Walk through', 'View', ['Digit3'], { walk: true }),
  a('viewToggle', 'Switch between plan and 3D', 'View', ['KeyT'], { walk: true }),
  a('floorUp', 'Floor up', 'View', ['PageUp']),
  a('floorDown', 'Floor down', 'View', ['PageDown']),
  a('wallsUp', 'Raise walls', 'View', ['Home']),
  a('wallsDown', 'Lower walls', 'View', ['End']),
  a('grid', 'Show the grid', 'View', ['KeyG']),
  a('snap', 'Snapping on or off', 'View', ['KeyX']),
  a('nightDay', 'Day or night', 'View', ['KeyL']),
  a('help', 'Show this list', 'View', ['Shift+Slash', 'F1'], { walk: true }),
  a('stats', 'Show frame rate', 'View', ['Backquote'], { walk: true }),

  a('undo', 'Undo', 'Editing', ['Ctrl+KeyZ']),
  a('redo', 'Redo', 'Editing', ['Ctrl+KeyY', 'Ctrl+Shift+KeyZ']),
  a('copy', 'Copy', 'Editing', ['Ctrl+KeyC']),
  a('cut', 'Cut', 'Editing', ['Ctrl+KeyX']),
  a('paste', 'Paste', 'Editing', ['Ctrl+KeyV']),
  a('duplicate', 'Duplicate', 'Editing', ['Ctrl+KeyD']),
  a('save', 'Save the house to a file', 'Editing', ['Ctrl+KeyS']),
  a('delete', 'Delete the selection', 'Editing', ['Delete', 'Backspace']),
  a('cancel', 'Cancel, or leave walk mode', 'Editing', ['Escape'], { walk: true }),

  a('rotateLeft', 'Rotate left', 'Placing', ['KeyZ', 'Comma']),
  a('rotateRight', 'Rotate right', 'Placing', ['KeyC', 'Period']),
  a('mirror', 'Mirror a staircase', 'Placing', ['Shift+KeyF']),
  a('raise', 'Raise the item', 'Placing', ['Digit9'], { repeat: true }),
  a('lower', 'Lower the item', 'Placing', ['Digit0'], { repeat: true }),
  a('sizeUp', 'Larger: stair width or brush', 'Placing', ['BracketRight'], { repeat: true }),
  a('sizeDown', 'Smaller: stair width or brush', 'Placing', ['BracketLeft'], { repeat: true }),
  a('variantNext', 'Next colour', 'Placing', ['Equal', 'NumpadAdd']),
  a('variantPrev', 'Previous colour', 'Placing', ['Minus', 'NumpadSubtract']),
];

export const actionById = (id: string) => ACTIONS.find((x) => x.id === id)!;

/** Keys that only modify other actions. They are not shown as bindable keys. */
const MODIFIER_CODES = new Set(['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight']);
export const isModifierCode = (code: string) => MODIFIER_CODES.has(code);

/** `Ctrl+Shift+KeyZ` for a keyboard event, or null when only a modifier is down. */
export function comboOf(e: Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): string | null {
  if (!e.code || isModifierCode(e.code)) return null;
  // A question mark sits on different keys on different layouts.
  const code = e.key === '?' ? 'Slash' : e.code;
  const shift = e.shiftKey || e.key === '?';
  return `${e.ctrlKey || e.metaKey ? 'Ctrl+' : ''}${shift ? 'Shift+' : ''}${e.altKey ? 'Alt+' : ''}${code}`;
}

/** Plain code of a combo: `Ctrl+Shift+KeyZ` → `KeyZ`. */
export const codeOf = (combo: string) => combo.split('+').pop()!;

const NAMES: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Delete: 'Del', Backspace: 'Bksp', PageUp: 'PgUp', PageDown: 'PgDn',
  Backquote: '`', Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Equal: '=', Minus: '-', NumpadAdd: 'Num +', NumpadSubtract: 'Num −',
};
/** Short readable name for a combo. */
export function labelOf(combo: string): string {
  const parts = combo.split('+');
  const code = parts.pop()!;
  if (code === 'Slash' && parts.join() === 'Shift') return '?';
  return [...parts, NAMES[code] ?? code.replace(/^Key|^Digit/, '')].join(' + ');
}

const SAVE_KEY = 'hearthline.keys.v1';
type Overrides = Record<string, string[]>;

function loadOverrides(): Overrides {
  try {
    const data = JSON.parse(globalThis.localStorage?.getItem(SAVE_KEY) ?? '{}');
    const known = new Set(ACTIONS.map((x) => x.id));
    return Object.fromEntries(Object.entries(data).filter(([id, keys]) => known.has(id) && Array.isArray(keys) && keys.every((k) => typeof k === 'string')) as [string, string[]][]);
  } catch {
    return {};
  }
}

export const bindingsOf = (overrides: Overrides, id: string) => overrides[id] ?? actionById(id).keys;

/** The action already using this combo, ignoring `except`. Camera keys ignore modifiers. */
export function conflict(overrides: Overrides, combo: string, except: string): Action | undefined {
  return ACTIONS.find((x) => x.id !== except && bindingsOf(overrides, x.id).some((k) => (x.hold ? codeOf(k) === codeOf(combo) : k === combo)));
}

interface KeymapState {
  overrides: Overrides;
  /** Action currently waiting for a new key. */
  capturing: string | null;
  bind: (id: string, combo: string) => string | null;
  reset: (id?: string) => void;
  capture: (id: string | null) => void;
}

export const useKeymap = create<KeymapState>((set, get) => ({
  overrides: loadOverrides(),
  capturing: null,
  bind: (id, combo) => {
    const { overrides } = get();
    const other = conflict(overrides, combo, id);
    if (other) return `${labelOf(combo)} is already used for “${other.label}”.`;
    const next = { ...overrides, [id]: [combo] };
    set({ overrides: next, capturing: null });
    return null;
  },
  reset: (id) =>
    set(({ overrides }) => {
      if (!id) return { overrides: {} };
      const { [id]: _removed, ...rest } = overrides;
      return { overrides: rest };
    }),
  capture: (capturing) => set({ capturing }),
}));

useKeymap.subscribe((s, prev) => {
  if (s.overrides === prev.overrides) return;
  try {
    globalThis.localStorage?.setItem(SAVE_KEY, JSON.stringify(s.overrides));
  } catch {
    // Bindings simply last until the page is closed.
  }
});

/** First key of an action, for a label next to a button. */
export function keyFor(id: string): string {
  const keys = bindingsOf(useKeymap.getState().overrides, id);
  return keys[0] ? labelOf(keys[0]) : '';
}

/** Combo → action id for the current bindings; hold actions are left out. */
export function lookup(overrides: Overrides): Map<string, string> {
  const map = new Map<string, string>();
  for (const x of ACTIONS) if (!x.hold) for (const k of bindingsOf(overrides, x.id)) map.set(k, x.id);
  return map;
}

// Keys currently held down, for movement.
export const held = new Set<string>();
export const isTyping = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (isTyping(e) || e.ctrlKey || e.metaKey) return;
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
}

/** Is any key of this hold action down? Modifiers such as Shift are ignored. */
export const isHeld = (id: string) => bindingsOf(useKeymap.getState().overrides, id).some((k) => held.has(codeOf(k)));
/** +1 when `plus` is held, −1 when `minus` is, 0 for both or neither. */
export const axisOf = (plus: string, minus: string) => Number(isHeld(plus)) - Number(isHeld(minus));
