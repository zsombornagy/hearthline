import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { instantiate, itemDef } from '../catalog/catalog';
import { useMyPictures } from '../library/myPictures';
import { partOnly } from '../catalog/parts';
import { matte } from '../catalog/kit';
import { laidSurface } from '../materials/layout';
import { PITCH_FLOOR, pitchFloor } from '../materials/pitch';
import { subtractAll } from '../model/clip';
import { add, lerp2, mul, pointInPolygon, rotate } from '../model/geometry';
import { findRooms, roomFloorLayout, roomFloorMaterial, roomFloorTint, roomId, wallRoomSides, type Room } from '../model/rooms';
import { poolOutline, poolRects } from '../model/pools';
import { groundHeight } from '../model/ground';
import { floorElevation, SLAB, WALL_HEIGHT, type Floor, type Item, type Roof, type Stair, type Terrain, type Vec2, type Wall } from '../model/types';
import { nearestWall, wallLength, wallNormal } from '../model/walls';
import { useStore } from '../store/store';
import { usePartHint } from './partHint';
import { guardRuns, stairOpenings, stairOutline, stairRails } from '../model/stairs';
import { buildGuards, buildOpening, buildRoof, buildStair, buildWall, buildWell } from './builders';
import { GeoBuilder, triangles } from './geo';
import { wake } from './render';

/** Free GPU buffers of generated geometry when it is replaced. */
function useDisposed<T>(make: () => T, deps: unknown[], geometries: (t: T) => THREE.BufferGeometry[]) {
  const value = useMemo(make, deps);
  useEffect(() => () => geometries(value).forEach((g) => g.dispose()), [value]);
  return value;
}

type WallDisplay = 'up' | 'cutaway' | 'down';
const STUB = 0.16;
/** Walls currently shown as stubs, so that things hung on them can hide too. */
const loweredWalls = new Set<string>();

function WallView({ floor, index, wall, rooms, display }: { floor: Floor; index: number; wall: Wall; rooms: readonly Room[]; display: WallDisplay }) {
  const openings = floor.openings.filter((o) => o.wallId === wall.id);
  const signature = JSON.stringify(openings);
  const below = index === 0 ? 0 : SLAB;
  const full = useDisposed(() => buildWall(floor.walls, wall, openings, WALL_HEIGHT, below), [floor.walls, wall, signature, below], (m) => [m.geometry]);
  const stub = useDisposed(() => buildWall(floor.walls, wall, openings.filter((o) => o.kind === 'door'), STUB, below), [floor.walls, wall, signature, below], (m) => [m.geometry]);
  const foundation = useDisposed(() => {
    if (index !== 0) return null;
    const m = buildWall(floor.walls, wall, [], 0.001, floorElevation(0) + 0.05);
    m.material = matte('#8d877d', 0.95);
    return m;
  }, [floor.walls, wall, index], (m) => (m ? [m.geometry] : []));
  const doors = useMemo(
    () =>
      openings.map((o) => {
        const g = buildOpening(o, wall.thickness, wall);
        const L = wallLength(wall);
        const c = lerp2(wall.a, wall.b, o.offset / L);
        g.position.set(c.x, o.sill, c.y);
        g.rotation.y = -Math.atan2(wall.b.y - wall.a.y, wall.b.x - wall.a.x);
        g.userData.pick = { kind: 'opening', id: o.id, floor: index };
        return g;
      }),
    [signature, wall, index],
  );
  useEffect(() => () => doors.forEach((d) => d.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())), [doors]);
  const sides = useMemo(() => wallRoomSides(wall, rooms), [wall, rooms]);
  const tall = useRef<THREE.Group>(null);
  const low = useRef<THREE.Group>(null);
  const mid = mul(add(wall.a, wall.b), 0.5);
  const n = wallNormal(wall);

  useFrame(({ camera }, delta) => {
    // Frames can be far apart when idle; never take a huge animation step.
    const dt = Math.min(delta, 0.05);
    let lowered = display === 'down';
    if (display === 'cutaway') {
      const facingA = (camera.position.x - mid.x) * n.x + (camera.position.z - mid.y) * n.y > 0;
      lowered = facingA ? sides[1] : sides[0];
    }
    // Things hung on this wall, and its shadow, catch up on the next frame.
    if (tall.current!.visible === lowered) wake(100, true);
    tall.current!.visible = !lowered;
    if (lowered) loweredWalls.add(wall.id);
    else loweredWalls.delete(wall.id);
    low.current!.visible = lowered;
    const walking = useStore.getState().view === 'walk';
    for (const g of doors) {
      const near = walking && Math.hypot(camera.position.x - g.position.x, camera.position.z - g.position.z) < 1.7 && Math.abs(camera.position.y - floorElevation(index) - 1.6) < 1;
      for (const leaf of g.getObjectsByProperty('name', 'leaf')) {
        // 0 is shut, 1 fully open: swung on its hinges, or slid or lifted out of the way.
        const target = near ? 1 : 0;
        const t0: number = leaf.userData.t ?? 0;
        if (Math.abs(t0 - target) < 0.002) continue;
        const t = Math.abs(t0 - target) < 0.004 ? target : THREE.MathUtils.damp(t0, target, 6, dt);
        leaf.userData.t = t;
        const slide = leaf.userData.slide as [number, number, number] | undefined;
        if (slide) leaf.position.set(slide[0] * t, slide[1] * t, slide[2] * t);
        else leaf.rotation.y = leaf.userData.swing * 1.55 * t;
        wake(100, true);
      }
    }
  });

  return (
    <group userData={{ pick: { kind: 'wall', id: wall.id, floor: index } }}>
      <group ref={tall}>
        <primitive object={full} />
        {doors.map((d) => <primitive key={d.uuid} object={d} />)}
      </group>
      <group ref={low}>
        <primitive object={stub} />
      </group>
      {foundation && <primitive object={foundation} />}
    </group>
  );
}

function RoomView({ floor, index, room, holes, ceilingHoles, pools }: { floor: Floor; index: number; room: Room; holes: Stair[]; ceilingHoles: Stair[]; pools: Vec2[][] }) {
  const material = roomFloorMaterial(floor, room);
  const key = JSON.stringify([room.polygon, room.holes, holes, ceilingHoles, pools]);
  const [ground, ceiling] = useDisposed(
    () => {
      const g = new GeoBuilder();
      const inner = room.holes.flatMap(triangles);
      for (const piece of subtractAll(triangles(room.polygon), [...inner, ...holes.flatMap(stairOpenings), ...pools])) g.slab(0, piece, [], 0.002, true);
      const c = new GeoBuilder();
      for (const piece of subtractAll(triangles(room.polygon), [...inner, ...ceilingHoles.flatMap(stairOpenings)])) c.slab(0, piece, [], WALL_HEIGHT - 0.004, false);
      return [g.build(1), c.build(1)];
    },
    [key],
    (list) => list,
  );
  return (
    <>
      <mesh geometry={ground} material={material === PITCH_FLOOR ? pitchFloor(room.polygon) : laidSurface(material, roomFloorTint(floor, room), roomFloorLayout(floor, room))} receiveShadow userData={{ pick: { kind: 'room', id: roomId(room), floor: index } }} />
      <mesh geometry={ceiling} material={matte('#f2efe8', 0.95)} castShadow raycast={() => null} />
    </>
  );
}

/** Lights up the part pointed at in the Parts list, even where something is in front of it. */
const LIT = new THREE.MeshBasicMaterial({ color: '#e2ac5a', transparent: true, opacity: 0.6, depthTest: false, depthWrite: false, side: THREE.DoubleSide });

function ItemView({ item, index, rooms, walls, terrain, open }: { item: Item; index: number; rooms: readonly Room[]; walls: Wall[]; terrain: Terrain; open: boolean }) {
  const def = itemDef(item.catalogId);
  // A picture added, resized or deleted changes the pieces that use it.
  const pictures = useMyPictures((s) => (item.parts ? s.version : 0));
  const object = useMemo(() => def && instantiate(def, item.variant, { color: item.color, parts: item.parts }), [def, item.variant, item.color, item.parts, pictures]);
  const pointed = usePartHint((s) => (s.item === item.id ? s.part : null));
  const lit = useMemo(() => def && pointed && partOnly(def, pointed, LIT), [def, pointed]);
  const houseLevel = useStore((s) => s.project.houseLevel);
  const surroundings = useStore((s) => s.project.surroundings);
  const group = useRef<THREE.Group>(null);
  const host = useMemo(() => {
    // Balconies stay put when the wall they hang on is cut away.
    if (def?.mount !== 'wall' || def.walkable !== undefined) return undefined;
    // The wall behind the item is the one nearest to its back.
    const back = add(item, rotate({ x: 0, y: -def.size[2] / 2 }, item.rot));
    return nearestWall(walls, back, 0.3)?.wall.id;
  }, [def, item, walls]);
  useFrame(() => {
    if (group.current) group.current.visible = !host || !loweredWalls.has(host);
  });
  // Flush ceiling fittings would float in mid-air once the room is opened up.
  if (!object || (open && def!.id === 'ceilingLight')) return null;
  const outside = index === 0 && !rooms.some((r) => pointInPolygon(item, r.polygon));
  const ground = outside ? groundHeight({ houseLevel, surroundings }, terrain, item) - floorElevation(0) : 0;
  const scale: [number, number, number] = item.size ? [item.size[0] / def!.size[0], 1, item.size[1] / def!.size[2]] : [1, 1, 1];
  return (
    <group ref={group} position={[item.x, ground + item.elevation + (def!.mount === 'rug' ? 0.004 : 0), item.y]} rotation={[0, -item.rot, 0]} userData={{ pick: { kind: 'item', id: item.id, floor: index } }}>
      <primitive object={object} scale={scale} />
      {lit && <primitive object={lit} scale={scale} userData={{ noPick: true }} />}
    </group>
  );
}

function StairView({ stair, index, floor }: { stair: Stair; index: number; floor: Floor }) {
  const { left, right } = stairRails(floor, stair);
  const object = useDisposed(() => buildStair(stair, { left, right }), [stair.width, stair.material, stair.shape, stair.mirror, stair.treads, stair.guard, stair.railColor, left, right], meshGeometries);
  return (
    <group position={[stair.x, 0, stair.y]} rotation={[0, -stair.rot, 0]} userData={{ pick: { kind: 'stair', id: stair.id, floor: index } }}>
      <primitive object={object} />
    </group>
  );
}

const meshGeometries = (g: THREE.Group) => {
  const list: THREE.BufferGeometry[] = [];
  g.traverse((o) => void (o instanceof THREE.Mesh && list.push(o.geometry)));
  return list;
};

/** The sides of the hole a stair from the floor below makes in this floor. */
function WellView({ stair }: { stair: Stair }) {
  const object = useDisposed(() => buildWell(stairOutline(stair), SLAB + 0.004), [stair.x, stair.y, stair.rot, stair.width, stair.shape, stair.mirror], (m) => [m.geometry]);
  return <primitive object={object} />;
}

/** Rails around the opening where a stair from the floor below arrives. */
function GuardView({ floor, index, stair }: { floor: Floor; index: number; stair: Stair }) {
  const object = useDisposed(() => buildGuards(stair.rails?.top === false ? [] : guardRuns(floor, stair), stair.guard ?? 'posts', stair.railColor), [floor.walls, stair], meshGeometries);
  return (
    <group userData={{ pick: { kind: 'stair', id: stair.id, floor: index - 1 } }}>
      <primitive object={object} />
    </group>
  );
}

function FloorView({ index, terrain, display }: { index: number; terrain: Terrain; display: WallDisplay }) {
  const floor = useStore((s) => s.project.floors[index]);
  const below = useStore((s) => s.project.floors[index - 1]);
  const rooms = useMemo(() => findRooms(floor.walls), [floor.walls]);
  const pools = useMemo(() => (index === 0 ? poolRects(floor.items, itemDef).map(poolOutline) : []), [floor.items, index]);
  const none: Stair[] = [];
  return (
    <group position={[0, floorElevation(index), 0]}>
      {floor.walls.map((w) => <WallView key={w.id} floor={floor} index={index} wall={w} rooms={rooms} display={display} />)}
      {rooms.map((r, i) => <RoomView key={i} floor={floor} index={index} room={r} holes={below?.stairs ?? none} ceilingHoles={floor.stairs} pools={pools} />)}
      {floor.items.map((item) => <ItemView key={item.id} item={item} index={index} rooms={rooms} walls={floor.walls} terrain={terrain} open={display !== 'up'} />)}
      {floor.stairs.map((s) => <StairView key={s.id} stair={s} index={index} floor={floor} />)}
      {below?.stairs.map((s) => <GuardView key={s.id} floor={floor} index={index} stair={s} />)}
      {below?.stairs.map((s) => <WellView key={`well${s.id}`} stair={s} />)}
    </group>
  );
}

function Roofs() {
  const roofs = useStore((s) => s.project.roofs);
  return (
    <>
      {roofs.map((r) => <RoofView key={r.id} roof={r} />)}
    </>
  );
}

function RoofView({ roof }: { roof: Roof }) {
  const object = useDisposed(() => buildRoof(roof), [roof.width, roof.depth, roof.pitch, roof.overhang, roof.type, roof.material, roof.gableMaterial], (g) => g.children.flatMap((c) => (c instanceof THREE.Mesh ? [c.geometry] : [])));
  return (
    <group position={[roof.x, floorElevation(roof.floorIndex) + WALL_HEIGHT, roof.y]} rotation={[0, -roof.rot, 0]} userData={{ pick: { kind: 'roof', id: roof.id, floor: roof.floorIndex } }}>
      <primitive object={object} />
    </group>
  );
}

export function House({ terrain }: { terrain: Terrain }) {
  const count = useStore((s) => s.project.floors.length);
  const active = useStore((s) => s.floorIndex);
  const view = useStore((s) => s.view);
  const exterior = useStore((s) => s.exterior);
  const wallMode = useStore((s) => s.wallMode);
  const everything = view === 'walk' || (exterior && view !== 'plan');
  const visible = everything ? count : active + 1;
  return (
    <>
      {Array.from({ length: visible }, (_, i) => (
        <FloorView key={i} index={i} terrain={terrain} display={!everything && view === 'orbit' && i === active ? wallMode : 'up'} />
      ))}
      {everything && <Roofs />}
    </>
  );
}
