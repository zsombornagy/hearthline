import { useStore } from '../store/store';
import { ACTIONS, bindingsOf, labelOf, useKeymap, type Group } from './keymap';

const GROUPS: Group[] = ['Camera', 'Walk', 'Tools', 'View', 'Placing', 'Editing'];
const FIXED: [string, string][] = [
  ['Right-drag · middle-drag · scroll', 'Orbit · pan · zoom'],
  ['Shift while moving', 'Faster camera'],
  ['Alt while placing', 'Flip snapping for that click'],
  ['Shift-click with wall paint', 'Paint the whole room'],
  ['Right-click', 'Cancel what you are drawing'],
];

/** Cheat sheet of every shortcut, with rebinding. */
export function KeyHelp() {
  const open = useStore((s) => s.help);
  const { overrides, capturing, capture, reset } = useKeymap();
  if (!open) return null;
  const close = () => {
    capture(null);
    useStore.getState().set({ help: false });
  };
  return (
    <div className="modal" onPointerDown={close}>
      <section className="keys" role="dialog" aria-label="Keyboard shortcuts" onPointerDown={(e) => e.stopPropagation()}>
        <header>
          <h2>Keyboard shortcuts</h2>
          <button onClick={() => reset()} disabled={!Object.keys(overrides).length}>Reset all</button>
          <button onClick={close}>Close</button>
        </header>
        <p className="note">Press Rebind, then the key you want. Esc cancels.</p>
        <div className="columns">
          {GROUPS.map((group) => (
            <div key={group}>
              <h3>{group}</h3>
              {ACTIONS.filter((a) => a.group === group).map((a) => (
                <div key={a.id} className="row">
                  <span>{a.label}</span>
                  <span className="chips">
                    {capturing === a.id ? <kbd className="wait">Press a key…</kbd> : bindingsOf(overrides, a.id).map((k) => <kbd key={k}>{labelOf(k)}</kbd>)}
                  </span>
                  <button className="mini" onClick={() => capture(capturing === a.id ? null : a.id)}>{capturing === a.id ? 'Cancel' : 'Rebind'}</button>
                  {overrides[a.id] && <button className="mini" title="Back to the default" onClick={() => reset(a.id)}>Reset</button>}
                </div>
              ))}
            </div>
          ))}
          <div>
            <h3>Mouse and modifiers</h3>
            {FIXED.map(([keys, what]) => (
              <div key={keys} className="row fixed"><span>{what}</span><kbd>{keys}</kbd></div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
