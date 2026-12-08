import { useStore } from '../store/store';

/** A spread of paint colours to start from; any colour can be picked. */
export const PALETTE = ['#f4f1ea', '#d8cfc0', '#a89f91', '#5d5a55', '#26272a', '#8c3f33', '#c56a3d', '#e3b04b', '#7a8b4f', '#3f6b57', '#3d5a73', '#6a7fb0', '#8a6a9c', '#d98c9a', '#a87f55', '#4a3526'];

/**
 * Colour choice: preset dots, a full picker and a reset. `value` undefined means
 * the original colour. Commits one undo step when the picker opens.
 */
export function ColorField({ label, value, onChange }: { label: string; value?: string; onChange: (color: string | undefined, live?: boolean) => void }) {
  return (
    <div className="color-field">
      <h3>{label}</h3>
      <div className="variants">
        {PALETTE.map((c) => <button key={c} aria-label={`Colour ${c}`} style={{ background: c }} className={value === c ? 'on' : ''} onClick={() => onChange(c)} />)}
        <label className={`picker ${value && !PALETTE.includes(value) ? 'on' : ''}`} title="Any colour" style={value && !PALETTE.includes(value) ? { background: value } : undefined}>
          <input
            type="color"
            value={value ?? '#ffffff'}
            onClick={() => useStore.getState().checkpoint()}
            onChange={(e) => onChange(e.target.value, true)}
          />
        </label>
        {value && <button className="reset" title="Original colour" onClick={() => onChange(undefined)}>×</button>}
      </div>
    </div>
  );
}
