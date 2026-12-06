import { describe, expect, it } from 'vitest';
import { ACTIONS, bindingsOf, codeOf, comboOf, conflict, labelOf, lookup } from './keymap';

const press = (code: string, mods: Partial<KeyboardEvent> = {}) => comboOf({ code, key: code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });

describe('keymap', () => {
  it('has unique action ids', () => expect(new Set(ACTIONS.map((x) => x.id)).size).toBe(ACTIONS.length));

  it('never gives one key to two actions', () => {
    const seen = new Map<string, string>();
    for (const x of ACTIONS) {
      for (const k of x.keys) {
        // Movement keys fire whatever else is held, so they need a unique plain key.
        const key = x.hold ? codeOf(k) : k;
        expect(seen.get(key), `${key} is bound to ${seen.get(key)} and ${x.id}`).toBeUndefined();
        seen.set(key, x.id);
      }
    }
    for (const x of ACTIONS.filter((y) => y.hold)) for (const k of x.keys) expect(ACTIONS.some((y) => !y.hold && y.keys.includes(codeOf(k)))).toBe(false);
  });

  it('reads key presses as combos', () => {
    expect(press('KeyZ', { ctrlKey: true, shiftKey: true })).toBe('Ctrl+Shift+KeyZ');
    expect(press('KeyS', { metaKey: true })).toBe('Ctrl+KeyS');
    expect(press('ShiftLeft', { shiftKey: true })).toBeNull();
    expect(comboOf({ code: 'Digit7', key: '?', ctrlKey: false, metaKey: false, shiftKey: true, altKey: false })).toBe('Shift+Slash');
  });

  it('finds actions by combo, leaving movement to the camera', () => {
    const map = lookup({});
    expect(map.get('KeyV')).toBe('toolSelect');
    expect(map.get('Ctrl+Shift+KeyZ')).toBe('redo');
    expect(map.get('KeyW')).toBeUndefined();
    expect(map.get('Ctrl+KeyZ')).toBe('undo');
  });

  it('applies and checks the player’s own bindings', () => {
    const own = { toolWall: ['KeyY'] };
    expect(bindingsOf(own, 'toolWall')).toEqual(['KeyY']);
    expect(lookup(own).get('KeyY')).toBe('toolWall');
    expect(lookup(own).get('KeyB')).toBeUndefined();
    expect(conflict(own, 'KeyV', 'toolWall')?.id).toBe('toolSelect');
    expect(conflict(own, 'KeyY', 'toolWall')).toBeUndefined();
    expect(conflict({}, 'Shift+KeyW', 'toolWall')?.id).toBe('camForward');
  });

  it('writes combos readably', () => {
    expect(labelOf('Ctrl+Shift+KeyZ')).toBe('Ctrl + Shift + Z');
    expect(labelOf('KeyV')).toBe('V');
    expect(labelOf('BracketLeft')).toBe('[');
    expect(labelOf('Shift+Slash')).toBe('?');
    expect(labelOf('PageUp')).toBe('PgUp');
    expect(labelOf('Backspace')).toBe('Bksp');
  });
});

describe('shortcut handlers', () => {
  it('exist for every action that is pressed rather than held', async () => {
    const { unhandled } = await import('./shortcuts');
    expect(unhandled).toEqual([]);
  });
});
