import { useState } from 'react';
import { CATALOG, CATEGORIES } from '../catalog/catalog';
import { materialsIn, swatch, type MaterialDef } from '../materials/materials';
import { openingStyle, OPENING_STYLES } from '../model/openings';
import { roofForFloor } from '../model/roof';
import { groundLevelUnder } from '../model/ground';
import { PLACES, placeOf } from '../model/places';
import { createTerrain, GROUND_COVERS, type BrushMode } from '../model/terrain';
import { HOUSE_LEVELS } from '../model/types';
import { pickVariant } from '../store/actions';
import { useStore, type Tool } from '../store/store';
import { Icon } from './icons';
import { keyFor, useKeymap } from './keymap';
import { runAction } from './shortcuts';
import { isActive, toolButton, TOOLS } from './tools';
import { stairLayout } from '../model/stairs';
import { useGhost } from '../scene/ghost';
import { StairOptions } from './StairOptions';
import { useOpeningThumbnails, useThumbnails } from './thumbnails';

export function ToolRail() {
  const tool = useStore((s) => s.tool);
  useKeymap((s) => s.overrides);
  return (
    <nav className="rail">
      {TOOLS.map((t) => (
        <button key={t.id} className={isActive(t, tool) ? 'on' : ''} onClick={(e) => { runAction(t.action); e.currentTarget.blur(); }}>
          <Icon name={t.id} />
          <span>{t.name}</span>
          <kbd>{keyFor(t.action)}</kbd>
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
  const q = query.trim().toLowerCase();
  // Searching matches names and categories, so "music" or "pool" finds a whole set.
  const list = CATALOG.filter((d) => (q ? d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q) : d.category === category));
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
          {current.variants.map((c, i) => <button key={c} aria-label={`Colour ${i + 1}`} style={{ background: c }} className={tool.type === 'item' && tool.variant === i && !tool.look?.color ? 'on' : ''} onClick={() => pickVariant(i)} />)}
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
  const kind = tool.type === 'opening' ? openingStyle(tool.style).kind : 'door';
  const styles = OPENING_STYLES.filter((s) => s.kind === kind);
  const thumb = useOpeningThumbnails(styles);
  if (tool.type !== 'opening') return null;
  return (
    <div className="cards">
      {styles.map((s) => (
        <button key={s.id} className={tool.style === s.id ? 'on' : ''} onClick={() => setTool({ type: 'opening', style: s.id })} title={`${s.width.toFixed(2)} × ${s.height.toFixed(2)} m`}>
          {thumb(`opening:${s.id}`) ? <img src={thumb(`opening:${s.id}`)} alt="" /> : <div className="blank" />}
          <span>{s.name}</span>
          <small>{s.width.toFixed(2)} × {s.height.toFixed(2)} m</small>
        </button>
      ))}
    </div>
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
    s.selectRoof(roof.id);
  };
  return (
    <>
      <button className="primary" onClick={auto}>Roof this floor automatically</button>
      <p>Or drag a rectangle to add a roof section. For L-shaped houses, use one section per wing.</p>
      <div className="list">
        {roofs.map((r, i) => (
          <button key={r.id} onClick={() => useStore.getState().selectRoof(r.id, r.floorIndex)}>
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
      <Surroundings />
      <HouseLevel />
      <p>Trees, fences and outdoor furniture are in Furnish → Garden.</p>
    </>
  );
}

/** What lies beyond the plot. */
function Surroundings() {
  const place = placeOf(useStore((s) => s.project.surroundings));
  const commit = useStore((s) => s.commit);
  return (
    <>
      <h3>Surroundings</h3>
      <div className="swatches">
        {PLACES.map((p) => (
          <button key={p.id} className={p === place ? 'on' : ''} onClick={() => commit((h) => ({ ...h, surroundings: p.id }))}>
            <i style={{ background: p.css }} />
            <span>{p.name}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Dig the house into the ground or lift it up. */
function HouseLevel() {
  const level = useStore((s) => s.project.houseLevel);
  const levelGround = useStore((s) => s.project.levelGround);
  const { checkpoint, mutate, commit } = useStore.getState();
  return (
    <>
      <h3>House</h3>
      <label className="field">
        <span>Level<b>{level > 0 ? '+' : ''}{level.toFixed(2)} m</b></span>
        <input
          type="range" min={HOUSE_LEVELS.min} max={HOUSE_LEVELS.max} step={0.05} value={level}
          onPointerDown={checkpoint} onKeyDown={checkpoint}
          onChange={(e) => mutate((p) => ({ ...p, houseLevel: Number(e.target.value) }))}
        />
      </label>
      <button onClick={() => commit((p) => ({ ...p, houseLevel: groundLevelUnder(p.terrain, p.floors[0]) }))}>Sit on the ground</button>
      <label className="check">
        <input type="checkbox" checked={levelGround} onChange={(e) => commit((p) => ({ ...p, levelGround: e.target.checked }))} />
        Level the ground around the house
      </label>
      <p>{levelGround ? 'The ground meets the house and slopes back to the garden.' : 'The ground stays as it is: the house can be buried in it or float above it.'}</p>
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

/** The left-hand panel for each tool that has choices to make. */
const PANELS: Partial<Record<Tool['type'], () => React.ReactNode>> = { item: Furnish, paint: Paint, opening: Doors, roof: RoofPanel, terrain: Garden, stair: Stairs };

export function Panel() {
  const tool = useStore((s) => s.tool);
  const Body = PANELS[tool.type];
  if (!Body) return null;
  return (
    <aside className="panel left">
      <h2>{toolButton(tool)?.name}</h2>
      <Body />
    </aside>
  );
}
