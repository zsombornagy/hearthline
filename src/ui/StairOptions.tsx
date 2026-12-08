import { STAIR_SHAPES } from '../model/stairs';
import type { StairDraft } from '../scene/ghost';

const TREADS: [StairDraft['treads'], string][] = [['closed', 'Closed'], ['open', 'Open']];
const GUARDS: [StairDraft['guard'], string][] = [['posts', 'Posts'], ['spindles', 'Spindles'], ['cable', 'Cable'], ['glass', 'Glass'], ['solid', 'Solid']];

function Chips<T extends string>({ title, list, value, onPick }: { title: string; list: [T, string][]; value: T; onPick: (v: T) => void }) {
  return (
    <>
      <h3>{title}</h3>
      <div className="chips">{list.map(([id, name]) => <button key={id} className={value === id ? 'on' : ''} onClick={() => onPick(id)}>{name}</button>)}</div>
    </>
  );
}

/** Shape and style pickers, shared by the stair tool and the inspector. */
export function StairOptions({ value, onChange }: { value: Omit<StairDraft, 'width'>; onChange: (c: Partial<StairDraft>) => void }) {
  return (
    <>
      <Chips title="Shape" list={STAIR_SHAPES.map((s) => [s.id, s.name])} value={value.shape} onPick={(shape) => onChange({ shape })} />
      {value.shape !== 'straight' && <button onClick={() => onChange({ mirror: !value.mirror })}>Turn the other way (F)</button>}
      <Chips title="Steps" list={TREADS} value={value.treads} onPick={(treads) => onChange({ treads })} />
      <Chips title="Railing style" list={GUARDS} value={value.guard} onPick={(guard) => onChange({ guard })} />
    </>
  );
}
