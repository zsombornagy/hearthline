import { useEffect, useState } from 'react';
import { colorOf, type ItemDef } from '../catalog/catalog';
import { FINISHES, partsOf, showsTexture } from '../catalog/parts';
import { updateById as patch } from '../model/lists';
import { changePart } from '../model/looks';
import type { Item, ItemPart } from '../model/types';
import { usePartHint } from '../scene/partHint';
import { useStore } from '../store/store';
import { ColorField } from './ColorField';
import { LayoutField } from './LayoutField';
import { PictureSwatches } from './MyPictures';

/** Parts shown before asking for the small ones too. */
const FIRST = 6;

/** The parts of a piece of furniture, each with a colour and a finish of its own. */
export function PartsPanel({ item, def }: { item: Item; def: ItemDef }) {
  const { commitFloor, mutateFloor } = useStore.getState();
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const point = (part: string | null) => usePartHint.setState({ item: item.id, part });
  // Nothing stays lit up once the panel closes.
  useEffect(() => () => usePartHint.setState({ item: null, part: null }), []);

  const parts = partsOf(def, colorOf(def, item.variant, item.color));
  const shown = all ? parts : parts.slice(0, FIRST);
  const part = parts.find((p) => p.id === open);
  const look = open ? item.parts?.[open] : undefined;
  const change = (id: string, c: ItemPart, live = false) =>
    (live ? mutateFloor : commitFloor)((f) => ({ ...f, items: f.items.map((i) => (i.id === item.id ? { ...i, parts: changePart(i.parts, id, c) } : i)) }));

  return (
    <section>
      <h3>Parts</h3>
      <div className="parts" onPointerLeave={() => point(null)}>
        {shown.map((p) => (
          <button
            key={p.id}
            className={p.id === open ? 'on' : ''}
            aria-expanded={p.id === open}
            onPointerEnter={() => point(p.id)}
            onFocus={() => point(p.id)}
            onBlur={() => point(null)}
            onClick={() => setOpen(p.id === open ? null : p.id)}
          >
            <i style={{ background: item.parts?.[p.id]?.color ?? p.color }} />
            <span>{p.name}</span>
            {item.parts?.[p.id] && <b title="Changed">•</b>}
          </button>
        ))}
        {parts.length > FIRST && <button onClick={() => setAll(!all)}>{all ? 'Fewer' : `${parts.length - FIRST} more`}</button>}
      </div>
      {part && (
        <>
          <ColorField label={`${part.name}: colour`} value={look?.color} onChange={(color, live) => change(part.id, { color }, live)} />
          {part.finish && (
            <>
              <h3>{part.name}: finish</h3>
              <div className="swatches">
                {FINISHES.map((f) => (
                  // Its own finish goes back to the original, which may be finer than the general one.
                  <button key={f.id} className={(look?.finish ?? part.finish) === f.id ? 'on' : ''} onClick={() => change(part.id, { finish: f.id === part.finish ? undefined : f.id })}>
                    <i style={{ background: f.css }} />
                    <span>{f.name}</span>
                  </button>
                ))}
              </div>
              <PictureSwatches value={look?.finish} onPick={(finish) => change(part.id, { finish: finish === look?.finish ? undefined : finish })} />
            </>
          )}
          {showsTexture(part, look) && (
            <LayoutField key={part.id} label={`${part.name}: texture`} value={look?.layout} onChange={(layout, live) => change(part.id, { layout }, live)} />
          )}
        </>
      )}
      {item.parts && <button onClick={() => commitFloor((f) => ({ ...f, items: patch(f.items, item.id, { parts: undefined }) }))}>Reset all parts</button>}
    </section>
  );
}
