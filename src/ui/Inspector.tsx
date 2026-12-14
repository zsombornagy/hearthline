import { itemDef, lowestElevation } from '../catalog/catalog';
import { materialDef, materialsIn } from '../materials/materials';
import { PITCH_FLOOR } from '../materials/pitch';
import { tidyLayout } from '../model/looks';
import { openingStyle, OPENING_STYLES } from '../model/openings';
import { updateById as patch } from '../model/lists';
import { findRooms, layRoom, paintRoom, roomById, roomFloorLayout, roomFloorMaterial, roomFloorTint } from '../model/rooms';
import type { Floor, Item, Opening, Project, Roof, RoofType, Stair, Wall } from '../model/types';
import { fitOpening, wallLength } from '../model/walls';
import { sizeOf } from '../model/placement';
import { stairRails } from '../model/stairs';
import { changeStair, duplicateSelection, remove, rotateSelection } from '../store/actions';
import { useStore } from '../store/store';
import { Swatches } from './Panels';
import { StairOptions } from './StairOptions';
import { ColorField } from './ColorField';
import { LayoutField } from './LayoutField';
import { PartsPanel } from './PartsPanel';
import { PlacedPanel } from './PlacedPanel';

function Range({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (n: number) => void }) {
  return (
    <label className="field">
      <span>{label}<b>{value.toFixed(step < 1 ? 2 : 0)}{unit}</b></span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        // One undo step per slider drag.
        onPointerDown={() => useStore.getState().checkpoint()}
        onKeyDown={() => useStore.getState().checkpoint()}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function ItemPanel({ item }: { item: Item }) {
  const { commitFloor, mutateFloor } = useStore.getState();
  const def = itemDef(item.catalogId);
  if (!def) return null;
  const size = sizeOf(item, def);
  // Resizable pieces go from 40% to 250% of their catalogue size, in 5 cm steps.
  const resize = (axis: 0 | 1) => (n: number) =>
    mutateFloor((f) => ({ ...f, items: patch(f.items, item.id, { size: axis === 0 ? [n, size[2]] : [size[0], n] }) }));
  const span = (n: number) => ({ min: Math.round(n * 8) / 20, max: Math.round(n * 50) / 20 });
  return (
    <>
      <h2>{def.name}</h2>
      <p>{size[0].toFixed(2)} × {size[2].toFixed(2)} × {size[1].toFixed(2)} m</p>
      <div className="variants">
        {def.variants.map((c, i) => <button key={c} aria-label={`Colour ${i + 1}`} style={{ background: c }} className={item.variant === i && !item.color ? 'on' : ''} onClick={() => commitFloor((f) => ({ ...f, items: patch(f.items, item.id, { variant: i, color: undefined }) }))} />)}
      </div>
      <ColorField label="Custom colour" value={item.color} onChange={(color, live) => (live ? mutateFloor : commitFloor)((f) => ({ ...f, items: patch(f.items, item.id, { color }) }))} />
      <PartsPanel key={item.id} item={item} def={def} />
      {def.resizable && (
        <>
          <Range label="Width" value={size[0]} {...span(def.size[0])} step={0.05} unit=" m" onChange={resize(0)} />
          <Range label="Depth" value={size[2]} {...span(def.size[2])} step={0.05} unit=" m" onChange={resize(1)} />
        </>
      )}
      <Range label={lowestElevation(def) < 0 ? 'Height (below the ground when negative)' : 'Height above floor'} value={item.elevation} min={lowestElevation(def)} max={2.7} step={0.01} unit=" m" onChange={(elevation) => mutateFloor((f) => ({ ...f, items: patch(f.items, item.id, { elevation }) }))} />
      <div className="row">
        <button onClick={() => rotateSelection(Math.PI / 4)}>Rotate 45°</button>
        <button onClick={duplicateSelection}>Duplicate</button>
      </div>
    </>
  );
}

function OpeningPanel({ opening, floor }: { opening: Opening; floor: Floor }) {
  const { commitFloor, mutateFloor } = useStore.getState();
  const wall = floor.walls.find((w) => w.id === opening.wallId)!;
  const change = (c: Partial<Opening>) => (f: Floor) => ({ ...f, openings: patch(f.openings, opening.id, c) });
  const resize = (width: number) => mutateFloor((f) => {
    const offset = fitOpening(f, wall, opening.offset, width, opening.id);
    return offset == null ? f : change({ width, offset })(f);
  });
  return (
    <>
      <h2>{openingStyle(opening.style).name}</h2>
      <select value={opening.style} onChange={(e) => commitFloor(change({ style: e.target.value }))}>
        {OPENING_STYLES.filter((s) => s.kind === opening.kind).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <Range label="Width" value={opening.width} min={0.5} max={3.5} step={0.05} unit=" m" onChange={resize} />
      <Range label="Height" value={opening.height} min={0.4} max={2.75 - opening.sill} step={0.05} unit=" m" onChange={(height) => mutateFloor(change({ height }))} />
      {opening.kind === 'window' && <Range label="Sill height" value={opening.sill} min={0.05} max={2.75 - opening.height} step={0.05} unit=" m" onChange={(sill) => mutateFloor(change({ sill }))} />}
      {opening.kind === 'door' && <button onClick={() => rotateSelection(0)}>Swap hinge side</button>}
      <ColorField label="Frame colour" value={opening.frameColor} onChange={(frameColor, live) => (live ? mutateFloor : commitFloor)(change({ frameColor }))} />
      {opening.kind === 'door' && opening.style !== 'archway' && <ColorField label="Door colour" value={opening.leafColor} onChange={(leafColor, live) => (live ? mutateFloor : commitFloor)(change({ leafColor }))} />}
    </>
  );
}

/** Whether a wall or floor finish has a pattern to size, turn and shift. */
const canLayOut = (id: string) => id !== PITCH_FLOOR && !materialDef(id).plain;

function WallPanel({ wall }: { wall: Wall }) {
  const { commitFloor, mutateFloor } = useStore.getState();
  const change = (c: Partial<Wall>) => (f: Floor) => ({ ...f, walls: patch(f.walls, wall.id, c) });
  return (
    <>
      <h2>Wall</h2>
      <p>{wallLength(wall).toFixed(2)} m long</p>
      <Range label="Thickness" value={wall.thickness} min={0.08} max={0.4} step={0.01} unit=" m" onChange={(thickness) => mutateFloor(change({ thickness }))} />
      {(['matA', 'matB'] as const).map((side, i) => (
        <section key={side}>
          <h3>Face {i + 1}</h3>
          <Swatches list={materialsIn('wall')} value={wall[side]} onPick={(id) => commitFloor(change({ [side]: id }))} />
          <ColorField label="Tint" value={wall[side === 'matA' ? 'tintA' : 'tintB']} onChange={(t, live) => (live ? mutateFloor : commitFloor)(change({ [side === 'matA' ? 'tintA' : 'tintB']: t }))} />
          {canLayOut(wall[side]) && (
            <LayoutField
              label={`Face ${i + 1} texture`}
              once={false}
              value={wall[side === 'matA' ? 'layoutA' : 'layoutB']}
              onChange={(l, live) => (live ? mutateFloor : commitFloor)(change({ [side === 'matA' ? 'layoutA' : 'layoutB']: tidyLayout(l) }))}
            />
          )}
        </section>
      ))}
    </>
  );
}

function RoofPanel({ roof }: { roof: Roof }) {
  const { commit, mutate } = useStore.getState();
  const change = (c: Partial<Roof>) => (p: Project) => ({ ...p, roofs: patch(p.roofs, roof.id, c) });
  return (
    <>
      <h2>Roof</h2>
      <div className="chips">{(['gable', 'hip', 'shed', 'flat'] as RoofType[]).map((t) => <button key={t} className={roof.type === t ? 'on' : ''} onClick={() => commit(change({ type: t }))}>{t}</button>)}</div>
      {roof.type !== 'flat' && <Range label="Pitch" value={roof.pitch} min={8} max={55} step={1} unit="°" onChange={(pitch) => mutate(change({ pitch }))} />}
      <Range label="Overhang" value={roof.overhang} min={0} max={1.2} step={0.05} unit=" m" onChange={(overhang) => mutate(change({ overhang }))} />
      <Range label="Length" value={roof.width} min={1} max={30} step={0.1} unit=" m" onChange={(width) => mutate(change({ width }))} />
      <Range label="Span" value={roof.depth} min={1} max={30} step={0.1} unit=" m" onChange={(depth) => mutate(change({ depth }))} />
      <h3>Covering</h3>
      <Swatches list={materialsIn('roof')} value={roof.material} onPick={(material) => commit(change({ material }))} />
      {roof.type !== 'hip' && roof.type !== 'flat' && (
        <>
          <h3>Gable ends</h3>
          <Swatches list={materialsIn('wall')} value={roof.gableMaterial} onPick={(gableMaterial) => commit(change({ gableMaterial }))} />
        </>
      )}
      <button onClick={() => rotateSelection(Math.PI / 2)}>Turn ridge 90°</button>
    </>
  );
}

function StairPanel({ stair, floor }: { stair: Stair; floor: Floor }) {
  const { commitFloor } = useStore.getState();
  const rails = stairRails(floor, stair);
  const value = { shape: stair.shape ?? 'straight', mirror: stair.mirror ?? false, treads: stair.treads ?? 'closed', guard: stair.guard ?? 'posts' };
  return (
    <>
      <h2>Staircase</h2>
      <StairOptions value={value} onChange={(c) => changeStair(stair.id, () => c)} />
      <h3>Railings</h3>
      <div className="chips">
        {([['left', 'Left side'], ['right', 'Right side'], ['top', 'Round the opening']] as const).map(([side, name]) => (
          <button key={side} className={rails[side] ? 'on' : ''} title={stair.rails?.[side] === undefined ? 'Automatic: off where the side runs along a wall' : undefined} onClick={() => commitFloor((f) => ({ ...f, stairs: patch(f.stairs, stair.id, { rails: { ...stair.rails, [side]: !rails[side] } }) }))}>{name}</button>
        ))}
      </div>
      {stair.rails && <button onClick={() => commitFloor((f) => ({ ...f, stairs: patch(f.stairs, stair.id, { rails: undefined }) }))}>Automatic railings</button>}
      <Range label="Width" value={stair.width} min={0.8} max={1.8} step={0.05} unit=" m" onChange={(width) => changeStair(stair.id, () => ({ width }), true)} />
      <ColorField label="Handrail colour" value={stair.railColor} onChange={(railColor, live) => (live ? useStore.getState().mutateFloor : commitFloor)((f) => ({ ...f, stairs: patch(f.stairs, stair.id, { railColor }) }))} />
      <h3>Tread finish</h3>
      <Swatches list={materialsIn('floor')} value={stair.material} onPick={(material) => commitFloor((f) => ({ ...f, stairs: patch(f.stairs, stair.id, { material }) }))} />
      <button onClick={() => rotateSelection(Math.PI / 2)}>Rotate 90°</button>
    </>
  );
}

export function Inspector() {
  const selection = useStore((s) => s.selection);
  const project = useStore((s) => s.project);
  const floorIndex = useStore((s) => s.floorIndex);
  if (!selection) return null;
  const floor = project.floors[floorIndex];
  const { id, kind } = selection;
  let body = null;
  if (kind === 'item') { const x = floor.items.find((i) => i.id === id); body = x && <ItemPanel item={x} />; }
  if (kind === 'opening') { const x = floor.openings.find((i) => i.id === id); body = x && <OpeningPanel opening={x} floor={floor} />; }
  if (kind === 'wall') { const x = floor.walls.find((i) => i.id === id); body = x && <WallPanel wall={x} />; }
  if (kind === 'roof') { const x = project.roofs.find((i) => i.id === id); body = x && <RoofPanel roof={x} />; }
  if (kind === 'stair') { const x = floor.stairs.find((i) => i.id === id); body = x && <StairPanel stair={x} floor={floor} />; }
  if (kind === 'room') {
    const room = roomById(findRooms(floor.walls), id);
    body = room && (
      <>
        <h2>Room</h2>
        <p>{room.area.toFixed(1)} m²</p>
        <h3>Flooring</h3>
        <Swatches list={materialsIn('floor')} value={roomFloorMaterial(floor, room)} onPick={(m) => useStore.getState().commitFloor((f) => paintRoom(f, room, m))} />
        <ColorField label="Floor tint" value={roomFloorTint(floor, room)} onChange={(t, live) => { const s = useStore.getState(); (live ? s.mutateFloor : s.commitFloor)((f) => paintRoom(f, room, roomFloorMaterial(f, room), t ?? null)); }} />
        {canLayOut(roomFloorMaterial(floor, room)) && (
          <LayoutField label="Floor texture" once={false} value={roomFloorLayout(floor, room)} onChange={(l, live) => { const s = useStore.getState(); (live ? s.mutateFloor : s.commitFloor)((f) => layRoom(f, room, l)); }} />
        )}
      </>
    );
  }
  if (!body) return null;
  return (
    <PlacedPanel key={id}>
      {body}
      {kind !== 'room' && <button className="danger" onClick={() => remove(selection)}>Delete</button>}
    </PlacedPanel>
  );
}
