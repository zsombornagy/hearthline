import { useState } from 'react';
import { LAYOUT_SIZE } from '../model/looks';
import type { Layout, Repeat } from '../model/types';
import { useStore } from '../store/store';

const REPEATS: [Repeat, string, string][] = [
  ['repeat', 'Repeat', 'The texture repeats'],
  ['mirror', 'Mirror', 'Every other repeat is mirrored, which hides seams'],
  ['once', 'Once', 'The texture covers each side of the part once'],
];

/**
 * How a texture is laid on a part, wall or floor. Only the size shows at
 * first; turning, shifting and repeating are behind More. `onChange(layout,
 * live)` is live while a slider is dragged, and one undo step is taken when it
 * is grabbed. Walls and floors leave out Once (`once={false}`).
 */
export function LayoutField({ label, value, onChange, once = true }: { label: string; value?: Layout; onChange: (layout: Layout | undefined, live?: boolean) => void; once?: boolean }) {
  const [more, setMore] = useState(!!(value?.turn || value?.shift || value?.repeat));
  const l = value ?? {};
  const set = (c: Partial<Layout>, live = false) => onChange({ ...l, ...c }, live);
  const grab = () => useStore.getState().checkpoint();
  const slider = { onPointerDown: grab, onKeyDown: grab };
  const size = l.size ?? 1;
  const turn = l.turn ?? 0;
  const [x, y] = l.shift ?? [0, 0];
  return (
    <div className="layout-field">
      <h3>{label}</h3>
      <label className="field">
        <span>{l.repeat === 'once' ? 'Picture size' : 'Pattern size'}<b>{Math.round(size * 100)}%</b></span>
        <input type="range" min={Math.log2(LAYOUT_SIZE.min)} max={Math.log2(LAYOUT_SIZE.max)} step={0.02} value={Math.log2(size)} {...slider} onChange={(e) => set({ size: 2 ** Number(e.target.value) }, true)} />
      </label>
      {more && (
        <>
          <label className="field">
            <span>Turn<b>{turn}°</b></span>
            <div className="row slider-row">
              <input type="range" min={0} max={359} step={1} value={turn} {...slider} onChange={(e) => set({ turn: Number(e.target.value) }, true)} />
              <button title="Turn a quarter" onClick={() => set({ turn: (Math.floor(turn / 90) * 90 + 90) % 360 })}>↻ 90°</button>
            </div>
          </label>
          <label className="field">
            <span>Shift across<b>{Math.round(x * 100)}%</b></span>
            <input type="range" min={0} max={0.99} step={0.01} value={x} {...slider} onChange={(e) => set({ shift: [Number(e.target.value), y] }, true)} />
          </label>
          <label className="field">
            <span>Shift up<b>{Math.round(y * 100)}%</b></span>
            <input type="range" min={0} max={0.99} step={0.01} value={y} {...slider} onChange={(e) => set({ shift: [x, Number(e.target.value)] }, true)} />
          </label>
          <div className="segmented wide">
            {REPEATS.filter(([r]) => once || r !== 'once').map(([r, name, hint]) => (
              <button key={r} title={hint} className={(l.repeat ?? 'repeat') === r ? 'on' : ''} onClick={() => set({ repeat: r })}>{name}</button>
            ))}
          </div>
        </>
      )}
      <div className="row">
        <button onClick={() => setMore(!more)}>{more ? 'Less' : 'More'}</button>
        {value && <button onClick={() => onChange(undefined)}>Reset</button>}
      </div>
    </div>
  );
}
