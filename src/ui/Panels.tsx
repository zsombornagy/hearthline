import { useState } from 'react';
import { CATALOG, CATEGORIES } from '../catalog/catalog';
import { materialsIn, swatch, type MaterialDef } from '../materials/materials';
import { OPENING_STYLES } from '../model/openings';
import { roofForFloor } from '../model/roof';
import { createTerrain, GROUND_COVERS, type BrushMode } from '../model/terrain';
import { useStore, type Tool } from '../store/store';
import { Icon } from './icons';
import { stairLayout } from '../model/stairs';
import { useGhost } from '../scene/ghost';
import { StairOptions } from './StairOptions';
import { useThumbnails } from './thumbnails';

const TOOLS: { type: Tool['type']; name: string; make: Tool }[] = [
  { type: 'select', name: 'Select', make: { type: 'select' } },
  { type: 'room', name: 'Room', make: { type: 'room' } },
  { type: 'wall', name: 'Wall', make: { type: 'wall' } },
  { type: 'opening', name: 'Doors', make: { type: 'opening', style: 'interior' } },
  { type: 'paint', name: 'Paint', make: { type: 'paint', material: 'oak', target: 'floor' } },
  { type: 'item', name: 'Furnish', make: { type: 'item', catalogId: 'sofa', variant: 0 } },
  { type: 'stair', name: 'Stairs', make: { type: 'stair' } },
  { type: 'roof', name: 'Roof', make: { type: 'roof' } },
  { type: 'terrain', name: 'Garden', make: { type: 'terrain' } },
  { type: 'delete', name: 'Delete', make: { type: 'delete' } },
];

export function ToolRail() {
  const type = useStore((s) => s.tool.type);
  const setTool = useStore((s) => s.setTool);
  return (
    <nav className="rail">
      {TOOLS.map((t) => (
        <button key={t.type} className={type === t.type ? 'on' : ''} onClick={(e) => { setTool(t.make); e.currentTarget.blur(); }}>
          <Icon name={t.type} />
          <span>{t.name}</span>
        </button>
      ))}
    </nav>
  );
}

export function Swatches({ list, value, onPick }: { list: MaterialDef[]; value?: string; onPick: (id: string) => void }) {
  return (
    <div className="swatches">
      {list.map((m) => (
        <button key={m.id} className={value === m.id ? 'on' : ''} title={m.name} onClick={() => onPick(m.id)}>
          <i style={swatch(m)} />
          <span>{m.name}</span>
        </button>
      ))}
    </div>
  );
}

function Furnish() {
  const tool = useStore((s) => s.tool);
  const setTool = useStore((s) => s.setTool);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [query, setQuery] = useState('');
  const list = CATALOG.filter((d) => (query ? d.name.toLowerCase().includes(query.toLowerCase()) : d.category === category));
  const thumb = useThumbnails(list);
  const current = tool.type === 'item' ? CATALOG.find((d) => d.id === tool.catalogId) : undefined;
  return (
    <>
      <input className="search" placeholder="Search furniture" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="chips">
        {CATEGORIES.map((c) => <button key={c} className={!query && c === category ? 'on' : ''} onClick={() => { setCategory(c); setQuery(''); }}>{c}</button>)}
      </div>
      <div className="cards">
        {list.map((d) => (
          <button key={d.id} className={current?.id === d.id ? 'on' : ''} onClick={() => setTool({ type: 'item', catalogId: d.id, variant: 0 })}>
            {thumb(d.id) ? <img src={thumb(d.id)} alt="" /> : <div className="blank" />}
            <span>{d.name}</span>
          </button>
        ))}
        {!list.length && <p>Nothing matches “{query}”.</p>}
      </div>
      {current && current.variants.length > 1 && (
        <div className="variants">
          {current.variants.map((c, i) => <button key={c} aria-label={`Colour ${i + 1}`} style={{ background: c }} className={tool.type === 'item' && tool.variant === i ? 'on' : ''} onClick={() => setTool({ type: 'item', catalogId: current.id, variant: i })} />)}
        </div>
      )}
    </>
  );
}

function Paint() {
  const tool = useStore((s) => s.tool);
  const setTool = useStore((s) => s.setTool);
  if (tool.type !== 'paint') return null;
  const target = tool.target;
  return (
    <>
      <div className="segmented wide">
        {(['floor', 'wall'] as const).map((t) => <button key={t} className={target === t ? 'on' : ''} onClick={() => setTool({ type: 'paint', target: t, material: t === 'floor' ? 'oak' : 'plasterSage' })}>{t === 'floor' ? 'Floors' : 'Walls'}</button>)}
      </div>
      <Swatches list={materialsIn(target)} value={tool.material} onPick={(material) => setTool({ ...tool, material })} />
      <p>{target === 'floor' ? 'Click inside a room.' : 'Click one face of a wall. Shift-click paints the whole room.'}</p>
    </>
  );
}

function Doors() {
  const tool = useStore((s) => s.tool);
  const setTool = useStore((s) => s.setTool);
  if (tool.type !== 'opening') return null;
  return (
    <>
      {(['door', 'window'] as const).map((kind) => (
        <section key={kind}>
          <h3>{kind === 'door' ? 'Doors' : 'Windows'}</h3>
          <div className="list">
            {OPENING_STYLES.filter((s) => s.kind === kind).map((s) => (
              <button key={s.id} className={tool.style === s.id ? 'on' : ''} onClick={() => setTool({ type: 'opening', style: s.id })}>
                <span>{s.name}</span>
                <small>{s.width.toFixed(2)} × {s.height.toFixed(2)} m</small>
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function RoofPanel() {
  const floorIndex = useStore((s) => s.floorIndex);
  const roofs = useStore((s) => s.project.roofs);
  const auto = () => {
    const s = useStore.getState();
    const roof = roofForFloor(s.project.floors[s.floorIndex], s.floorIndex);
    if (!roof) return s.set({ message: 'Build some walls on this floor first.' });
    s.commit((p) => ({ ...p, roofs: [...p.roofs.filter((r) => r.floorIndex !== s.floorIndex), roof] }));
    useStore.setState({ tool: { type: 'select' }, exterior: true, selection: { kind: 'roof', id: roof.id } });
  };
  return (
    <>
      <button className="primary" onClick={auto}>Roof this floor automatically</button>
      <p>Or drag a rectangle to add a roof section. For L-shaped houses, use one section per wing.</p>
      <div className="list">
        {roofs.map((r, i) => (
          <button key={r.id} onClick={() => useStore.setState({ tool: { type: 'select' }, exterior: true, floorIndex: r.floorIndex, selection: { kind: 'roof', id: r.id } })}>
            <span>Section {i + 1}: {r.type}</span>
            <small>floor {r.floorIndex}{r.floorIndex === floorIndex ? ' (current)' : ''}</small>
          </button>
        ))}
      </div>
    </>
  );
}

function Garden() {
  const brush = useStore((s) => s.brush);
  const set = useStore((s) => s.set);
  const commit = useStore((s) => s.commit);
  const modes: [BrushMode, string][] = [['raise', 'Raise'], ['lower', 'Lower'], ['smooth', 'Smooth'], ['flatten', 'Flatten'], ['paint', 'Surface']];
  return (
    <>
      <div className="chips">{modes.map(([m, n]) => <button key={m} className={brush.mode === m ? 'on' : ''} onClick={() => set({ brush: { ...brush, mode: m } })}>{n}</button>)}</div>
      {brush.mode === 'paint' && <Swatches list={GROUND_COVERS.map((id) => materialsIn('ground').find((m) => m.id === id)!)} value={GROUND_COVERS[brush.cover]} onPick={(id) => set({ brush: { ...brush, cover: GROUND_COVERS.indexOf(id as (typeof GROUND_COVERS)[number]) } })} />}
      <label className="field">Brush size<input type="range" min={0.5} max={8} step={0.25} value={brush.radius} onChange={(e) => set({ brush: { ...brush, radius: Number(e.target.value) } })} /></label>
      {brush.mode !== 'paint' && <label className="field">Strength<input type="range" min={0.02} max={0.25} step={0.01} value={brush.strength} onChange={(e) => set({ brush: { ...brush, strength: Number(e.target.value) } })} /></label>}
      <button onClick={() => commit((p) => ({ ...p, terrain: createTerrain(p.terrain.size, p.terrain.res) }))}>Reset the garden</button>
      <p>Trees, fences and outdoor furniture are in Furnish → Garden.</p>
    </>
  );
}

function Stairs() {
  const draft = useGhost((s) => s.stair);
  const change = (c: Partial<typeof draft>) => useGhost.setState({ stair: { ...draft, ...c } });
  const [w, d] = stairLayout(draft).size;
  return (
    <>
      <StairOptions value={draft} onChange={change} />
      <label className="field">Width<input type="range" min={0.8} max={1.8} step={0.05} value={draft.width} onChange={(e) => change({ width: Number(e.target.value) })} /></label>
      <p>Takes {w.toFixed(1)} × {d.toFixed(1)} m, plus room to step on and off.</p>
    </>
  );
}

export function Panel() {
  const type = useStore((s) => s.tool.type);
  const body = type === 'item' ? <Furnish /> : type === 'paint' ? <Paint /> : type === 'opening' ? <Doors /> : type === 'roof' ? <RoofPanel /> : type === 'terrain' ? <Garden /> : type === 'stair' ? <Stairs /> : null;
  if (!body) return null;
  return (
    <aside className="panel left">
      <h2>{TOOLS.find((t) => t.type === type)!.name}</h2>
      {body}
    </aside>
  );
}
