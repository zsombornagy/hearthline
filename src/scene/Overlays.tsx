/** Placement previews, selection outlines and measurements. */
import { Html, Line } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { instantiate, itemDef } from '../catalog/catalog';
import { sizeOf } from '../model/placement';
import { add, dist, lerp2, mul } from '../model/geometry';
import { doorSymbol, doorways, mainEntrance } from '../model/entrance';
import { supportHeight } from '../model/ground';
import { openingStyle } from '../model/openings';
import { findRooms, roomById } from '../model/rooms';
import { stairLayout, toWorld } from '../model/stairs';
import { terrainHeight } from '../model/terrain';
import { floorElevation, STOREY, WALL_HEIGHT, type ItemLook, type Stair, type Terrain, type Vec2 } from '../model/types';
import { wallLength } from '../model/walls';
import { useStore } from '../store/store';
import { buildStair } from './builders';
import { useGhost } from './ghost';

const ACCENT = '#ffb547';
const BLOCKED = '#ff5a4d';

function Label({ at, y, text }: { at: Vec2; y: number; text: string }) {
  return (
    <Html position={[at.x, y, at.y]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div className="measure">{text}</div>
    </Html>
  );
}

function Outline({ size, position, rot, color = ACCENT }: { size: [number, number, number]; position: [number, number, number]; rot: number; color?: string }) {
  const geometry = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(size[0] + 0.04, size[1] + 0.04, size[2] + 0.04)), [size[0], size[1], size[2]]);
  return (
    <lineSegments geometry={geometry} position={[position[0], position[1] + size[1] / 2, position[2]]} rotation={[0, -rot, 0]} raycast={() => null} renderOrder={10}>
      <lineBasicMaterial color={color} depthTest={false} toneMapped={false} />
    </lineSegments>
  );
}

const heading = (a: Vec2, b: Vec2) => Math.atan2(b.y - a.y, b.x - a.x);

function SelectionOutline({ terrain }: { terrain: Terrain }) {
  const selection = useStore((s) => s.selection);
  const project = useStore((s) => s.project);
  const floorIndex = useStore((s) => s.floorIndex);
  const floor = project.floors[floorIndex];
  if (!selection) return null;
  const y = floorElevation(floorIndex);
  const { kind, id } = selection;
  if (kind === 'item') {
    const item = floor.items.find((i) => i.id === id);
    const def = item && itemDef(item.catalogId);
    if (!item || !def) return null;
    const base = supportHeight(project, floorIndex, item, findRooms(floor.walls), terrain) + item.elevation;
    return <Outline size={sizeOf(item, def)} position={[item.x, base, item.y]} rot={item.rot} />;
  }
  if (kind === 'wall' || kind === 'opening') {
    const opening = floor.openings.find((o) => o.id === id);
    const wall = floor.walls.find((w) => w.id === (opening?.wallId ?? id));
    if (!wall) return null;
    const L = wallLength(wall);
    const c = lerp2(wall.a, wall.b, opening ? opening.offset / L : 0.5);
    const size: [number, number, number] = opening ? [opening.width, opening.height, wall.thickness + 0.05] : [L, WALL_HEIGHT, wall.thickness];
    return (
      <>
        <Outline size={size} position={[c.x, y + (opening?.sill ?? 0), c.y]} rot={heading(wall.a, wall.b)} />
        <Label at={c} y={y + WALL_HEIGHT + 0.25} text={`${(opening ? opening.width : L).toFixed(2)} m`} />
      </>
    );
  }
  if (kind === 'stair') {
    const s = floor.stairs.find((x) => x.id === id);
    return s ? <Outline size={stairBox(s)} position={[s.x, y, s.y]} rot={s.rot} /> : null;
  }
  if (kind === 'roof') {
    const r = project.roofs.find((x) => x.id === id);
    return r ? <Outline size={[r.width, 0.2, r.depth]} position={[r.x, floorElevation(r.floorIndex) + WALL_HEIGHT, r.y]} rot={r.rot} /> : null;
  }
  const room = roomById(findRooms(floor.walls), id);
  if (!room) return null;
  return <Line points={[...room.polygon, room.polygon[0]].map((p) => [p.x, y + 0.03, p.y] as [number, number, number])} color={ACCENT} lineWidth={3} />;
}

/** Previews cannot be clicked and leave no shadow behind. */
function preview(o: THREE.Object3D) {
  o.raycast = () => {};
  o.castShadow = false;
}

function GhostItem({ catalogId, variant, look }: { catalogId: string; variant: number; look?: ItemLook }) {
  const object = useMemo(() => {
    const o = instantiate(itemDef(catalogId)!, variant, look);
    o.traverse(preview);
    return o;
  }, [catalogId, variant, look]);
  return <primitive object={object} />;
}

const stairBox = (s: Stair): [number, number, number] => {
  const [w, d] = stairLayout(s).size;
  return [w, STOREY, d];
};

function GhostStair({ stair }: { stair: Stair }) {
  const object = useMemo(() => {
    const o = buildStair(stair);
    o.traverse(preview);
    return o;
  }, [stair.shape, stair.mirror, stair.treads, stair.guard, stair.width]);
  return <primitive object={object} />;
}

function GhostView({ terrain }: { terrain: Terrain }) {
  const ghost = useGhost((s) => s.ghost);
  const floorIndex = useStore((s) => s.floorIndex);
  const walls = useStore((s) => s.project.floors[s.floorIndex].walls);
  if (!ghost) return null;
  const y = floorElevation(floorIndex);
  const flat = (p: Vec2, lift = 0.05): [number, number, number] => [p.x, y + lift, p.y];
  switch (ghost.type) {
    case 'cursor':
      return (
        <mesh position={flat(ghost.at)} rotation-x={-Math.PI / 2} raycast={() => null}>
          <ringGeometry args={[0.1, 0.15, 24]} />
          <meshBasicMaterial color={ACCENT} depthTest={false} toneMapped={false} />
        </mesh>
      );
    case 'segment':
    case 'rect': {
      const { a, b } = ghost;
      const corners = ghost.type === 'segment' ? [a, b] : [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }, a];
      const edges = ghost.type === 'segment' ? [[a, b]] : [[a, { x: b.x, y: a.y }], [{ x: b.x, y: a.y }, b]];
      return (
        <>
          {[0.05, WALL_HEIGHT].map((h) => <Line key={h} points={corners.map((p) => flat(p, h))} color={ACCENT} lineWidth={3} depthTest={false} />)}
          {corners.map((p, i) => <Line key={i} points={[flat(p, 0.05), flat(p, WALL_HEIGHT)]} color={ACCENT} lineWidth={1} />)}
          {edges.map(([p, q], i) => dist(p, q) > 0.1 && <Label key={i} at={mul(add(p, q), 0.5)} y={y + 0.4} text={`${dist(p, q).toFixed(2)} m`} />)}
        </>
      );
    }
    case 'item': {
      const def = itemDef(ghost.catalogId)!;
      const p = ghost.placement;
      const base = supportHeight(useStore.getState().project, floorIndex, p, findRooms(walls), terrain) + p.elevation;
      return (
        <>
          <group position={[p.x, base, p.y]} rotation={[0, -p.rot, 0]}>
            <GhostItem catalogId={ghost.catalogId} variant={ghost.variant} look={ghost.look} />
          </group>
          <Outline size={def.size} position={[p.x, base, p.y]} rot={p.rot} />
        </>
      );
    }
    case 'opening': {
      const s = openingStyle(ghost.style);
      const c = lerp2(ghost.wall.a, ghost.wall.b, ghost.offset / wallLength(ghost.wall));
      return <Outline size={[s.width, s.height, ghost.wall.thickness + 0.06]} position={[c.x, y + s.sill, c.y]} rot={heading(ghost.wall.a, ghost.wall.b)} />;
    }
    case 'stair': {
      const s = ghost.stair;
      return (
        <>
          <group position={[s.x, y, s.y]} rotation={[0, -s.rot, 0]}>
            <GhostStair stair={s} />
          </group>
          <Outline size={stairBox(s)} position={[s.x, y, s.y]} rot={s.rot} color={ghost.problem ? BLOCKED : ACCENT} />
          {ghost.problem && <Label at={s} y={y + STOREY + 0.3} text={ghost.problem} />}
        </>
      );
    }
    case 'area':
      return <Line points={[...ghost.polygon, ghost.polygon[0]].map((p) => flat(p, 0.03))} color={ACCENT} lineWidth={3} depthTest={false} />;
    case 'brush': {
      const points = Array.from({ length: 49 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const p = { x: ghost.at.x + Math.cos(a) * ghost.radius, y: ghost.at.y + Math.sin(a) * ghost.radius };
        return [p.x, terrainHeight(terrain, p) + 0.08, p.y] as [number, number, number];
      });
      return <Line points={points} color={ACCENT} lineWidth={2} />;
    }
  }
}

function RoomLabels() {
  const floorIndex = useStore((s) => s.floorIndex);
  const walls = useStore((s) => s.project.floors[s.floorIndex].walls);
  const rooms = useMemo(() => findRooms(walls), [walls]);
  return (
    <>
      {rooms.map((r, i) => <Label key={i} at={r.inner} y={floorElevation(floorIndex) + 0.2} text={`${r.area.toFixed(1)} m²`} />)}
    </>
  );
}

/** Step lines and an arrow pointing up, so stairs read clearly from above. */
function StairPlans() {
  const floorIndex = useStore((s) => s.floorIndex);
  const stairs = useStore((s) => s.project.floors[s.floorIndex].stairs);
  const y = floorElevation(floorIndex) + 0.05;
  return (
    <>
      {stairs.map((s) => {
        const { steps, bottom, top } = stairLayout(s);
        const point = (p: Vec2): [number, number, number] => {
          const w = toWorld(s, p);
          return [w.x, y, w.y];
        };
        const centres = steps.map((step) => mul(step.poly.reduce(add, { x: 0, y: 0 }), 1 / step.poly.length));
        if (s.shape === 'u') {
          const i = steps.findIndex((step) => step.landing);
          const { x: before } = centres[i - 1];
          const { x: after } = centres[i + 1];
          centres.splice(i, 1, { x: before, y: centres[i].y }, { x: after, y: centres[i].y });
        }
        // A spiral's step centres sit near the pole; use the outer part of each tread.
        const path = [bottom.at, ...(s.shape === 'spiral' ? steps.map((step) => mul(step.poly[2], 0.6)) : centres), top.at].map(point);
        const side = { x: -top.dir.y * 0.14, y: top.dir.x * 0.14 };
        const back = add(top.at, mul(top.dir, -0.22));
        return (
          <group key={s.id}>
            {steps.map((step, i) => <Line key={i} points={[...step.poly, step.poly[0]].map(point)} color="#2b2a27" lineWidth={1} depthTest={false} raycast={() => null} />)}
            <Line points={path} color={ACCENT} lineWidth={2} depthTest={false} raycast={() => null} />
            <Line points={[add(back, side), top.at, add(back, mul(side, -1))].map(point)} color={ACCENT} lineWidth={2} depthTest={false} raycast={() => null} />
          </group>
        );
      })}
    </>
  );
}

/**
 * Door symbols, so doors read from above: each leaf and its swing. Doors to
 * the outside are drawn in the accent colour, and the main entrance gets an
 * arrow leading in and a label.
 */
function DoorPlans() {
  const floorIndex = useStore((s) => s.floorIndex);
  const floor = useStore((s) => s.project.floors[s.floorIndex]);
  const { doors, main } = useMemo(() => ({ doors: doorways(floor), main: floorIndex === 0 ? mainEntrance(floor) : undefined }), [floor, floorIndex]);
  const y = floorElevation(floorIndex) + 0.06;
  const point = (p: Vec2): [number, number, number] => [p.x, y, p.y];
  return (
    <>
      {doors.map((d) =>
        doorSymbol(d).map((line, i) => (
          <Line key={`${d.opening.id}${i}`} points={line.map(point)} color={d.out ? ACCENT : '#2b2a27'} lineWidth={d === main ? 2.5 : 1.5} depthTest={false} raycast={() => null} />
        )),
      )}
      {main?.out && <EntranceMark centre={main.centre} out={main.out} y={y} />}
    </>
  );
}

/** An arrow from outside towards the main door, with a label. */
function EntranceMark({ centre, out, y }: { centre: Vec2; out: Vec2; y: number }) {
  const from = add(centre, mul(out, 1.6));
  const to = add(centre, mul(out, 0.45));
  const side = { x: -out.y * 0.22, y: out.x * 0.22 };
  const tip = add(to, mul(out, 0.3));
  const point = (p: Vec2): [number, number, number] => [p.x, y, p.y];
  return (
    <>
      <Line points={[from, to].map(point)} color={ACCENT} lineWidth={3} depthTest={false} raycast={() => null} />
      <Line points={[add(tip, side), to, add(tip, mul(side, -1))].map(point)} color={ACCENT} lineWidth={3} depthTest={false} raycast={() => null} />
      <Label at={add(centre, mul(out, 2.1))} y={y} text="Entrance" />
    </>
  );
}

/** A metre grid with quarter-metre lines, laid on the floor being built. */
function GridOverlay() {
  const floorIndex = useStore((s) => s.floorIndex);
  const [fine, coarse] = useMemo(() => {
    const make = (divisions: number, color: string, opacity: number) => {
      const grid = new THREE.GridHelper(60, divisions, color, color);
      const material = grid.material as THREE.LineBasicMaterial;
      Object.assign(material, { transparent: true, opacity, depthWrite: false, toneMapped: false });
      grid.raycast = () => null;
      return grid;
    };
    return [make(240, '#ffffff', 0.1), make(60, '#ffffff', 0.28)];
  }, []);
  const y = floorElevation(floorIndex) + 0.04;
  return (
    <>
      <primitive object={fine} position={[0, y, 0]} renderOrder={2} />
      <primitive object={coarse} position={[0, y + 0.002, 0]} renderOrder={3} />
    </>
  );
}

export function Overlays({ terrain }: { terrain: Terrain }) {
  const view = useStore((s) => s.view);
  const grid = useStore((s) => s.grid);
  if (view === 'walk') return null;
  return (
    <>
      {grid && <GridOverlay />}
      <GhostView terrain={terrain} />
      <SelectionOutline terrain={terrain} />
      {view === 'plan' && <RoomLabels />}
      {view === 'plan' && <StairPlans />}
      {view === 'plan' && <DoorPlans />}
    </>
  );
}
