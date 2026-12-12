import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type ComponentRef } from 'react';
import * as THREE from 'three';
import { itemDef } from '../catalog/catalog';
import { approach, mainEntrance } from '../model/entrance';
import { pointInPolygon } from '../model/geometry';
import { findRooms } from '../model/rooms';
import { LYING_EYE, seatInFront, SITTING_EYE, yawOf, type SeatSpot } from '../model/seats';
import { groundHeight } from '../model/ground';
import { EYE, walk, walkerHeight, type Walker } from '../model/walk';
import { floorElevation, type Project, type Terrain } from '../model/types';
import { useStore } from '../store/store';
import { axisOf, held } from '../ui/keymap';
import { playBalls, stopBalls } from './ballPlay';
import { wake } from './render';
import { useWalkHint, walkControls } from './walkControls';

/** Where the build cameras look; shared so switching views keeps your place. */
const focus = new THREE.Vector3(0, 1, 0);
const orbitEye = new THREE.Vector3(13, 13, 17);

const forwardInput = () => axisOf('camForward', 'camBack');
const sideInput = () => axisOf('camRight', 'camLeft');
const fastInput = () => held.has('ShiftLeft') || held.has('ShiftRight');

function BuildCamera({ plan }: { plan: boolean }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera);
  const floor = useStore((s) => s.floorIndex);

  useEffect(() => {
    focus.y = floorElevation(floor) + 0.8;
    wake();
  }, [floor]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const c = controls.current;
    if (!c) return;
    const f = forwardInput();
    const s = sideInput();
    if (f || s) {
      const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      if (plan) ahead.set(0, 0, -1);
      ahead.setY(0).normalize();
      const right = new THREE.Vector3(-ahead.z, 0, ahead.x);
      const speed = dt * (plan ? 10 : Math.max(5, camera.position.distanceTo(c.target) * 0.6)) * (fastInput() ? 2.5 : 1);
      const move = ahead.multiplyScalar(f * speed).addScaledVector(right, s * speed);
      camera.position.add(move);
      c.target.add(move);
      wake(100);
    }
    // Q and E move the point we look at up and down.
    const climb = axisOf('camUp', 'camDown');
    if (climb && !plan) {
      focus.y = THREE.MathUtils.clamp(focus.y + climb * dt * 4, 0.3, 30);
      wake(100);
    }
    const lift = (focus.y - c.target.y) * Math.min(1, dt * 8);
    if (!f && !s && Math.abs(lift) > 1e-4) {
      c.target.y += lift;
      camera.position.y += lift;
      wake(100);
    }
    c.update();
    focus.x = c.target.x;
    focus.z = c.target.z;
    if (!plan) orbitEye.copy(camera.position).sub(c.target);
  });

  const start: [number, number, number] = plan ? [focus.x, 60, focus.z + 0.001] : [focus.x + orbitEye.x, focus.y + orbitEye.y, focus.z + orbitEye.z];
  return (
    <>
      {plan ? <OrthographicCamera makeDefault position={start} zoom={48} near={0.1} far={200} /> : <PerspectiveCamera makeDefault position={start} fov={38} near={0.2} far={5000} />}
      <OrbitControls
        ref={controls}
        makeDefault
        target={[focus.x, focus.y, focus.z]}
        enableRotate={!plan}
        screenSpacePanning={plan}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minDistance={3}
        maxDistance={90}
        minZoom={12}
        maxZoom={200}
        zoomToCursor
        mouseButtons={{ LEFT: undefined, MIDDLE: THREE.MOUSE.PAN, RIGHT: plan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE }}
      />
    </>
  );
}

/**
 * Where walk mode starts: where it was left in this house; else, on an upper
 * floor shown on its own, in its largest room; else outside the main
 * entrance, facing it; else in front of the house.
 */
function startingPoint(): { walker: Walker; yaw: number; pitch: number } {
  const { project, floorIndex, exterior, walkedTo } = useStore.getState();
  if (walkedTo && project.floors[walkedTo.floor]) {
    const { yaw, pitch, ...walker } = walkedTo;
    return { walker, yaw, pitch };
  }
  const level = -0.04;
  if (floorIndex > 0 && !exterior) {
    const room = [...findRooms(project.floors[floorIndex].walls)].sort((a, b) => b.area - a.area)[0];
    if (room) return { walker: { ...room.inner, floor: floorIndex }, yaw: 0, pitch: level };
  }
  const door = mainEntrance(project.floors[0]);
  if (door) {
    const { at, facing } = approach(door, 4.5);
    return { walker: { ...at, floor: 0 }, yaw: Math.atan2(-facing.x, -facing.y), pitch: level };
  }
  const walls = project.floors[0].walls;
  if (!walls.length) return { walker: { x: 0, y: 6, floor: 0 }, yaw: 0, pitch: level };
  const xs = walls.flatMap((w) => [w.a.x, w.b.x]);
  const maxY = Math.max(...walls.flatMap((w) => [w.a.y, w.b.y]));
  return { walker: { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: maxY + 4.5, floor: 0 }, yaw: 0, pitch: level };
}

/** Height of an item's base: on the ground outside, on its floor inside, as House.tsx draws it. */
function baseOf(project: Project, floor: number, item: SeatSpot['item'], terrain: Terrain) {
  const outside = floor === 0 && !findRooms(project.floors[0].walls).some((r) => pointInPolygon(item, r.polygon));
  return (outside ? groundHeight(project, terrain, item) : floorElevation(floor)) + item.elevation;
}

/** One swing back and forth, in seconds, and how far it goes once going. */
const SWING_PERIOD = 2.6;
const SWING_ANGLE = 0.55;

/** Where the eyes are when seated, `t` seconds after sitting down. */
function seatedEye(project: Project, floor: number, seat: SeatSpot, terrain: Terrain, t: number) {
  const base = baseOf(project, floor, seat.item, terrain) + seat.spec.y;
  const { at, facing, spec } = seat;
  if (spec.swing) {
    // Hanging from the bar: the eyes ride the rope, swinging up to full height over a few seconds.
    const angle = SWING_ANGLE * Math.min(1, t / 4) * Math.sin((t * 2 * Math.PI) / SWING_PERIOD);
    const rope = spec.swing.rope;
    const reach = rope - SITTING_EYE;
    return new THREE.Vector3(at.x + facing.x * Math.sin(angle) * reach, base + rope - Math.cos(angle) * reach, at.y + facing.y * Math.sin(angle) * reach);
  }
  if (spec.lie) return new THREE.Vector3(at.x, base + LYING_EYE, at.y);
  // Sitting back in the seat, not over the knees.
  return new THREE.Vector3(at.x - facing.x * 0.1, base + SITTING_EYE, at.y - facing.y * 0.1);
}

function WalkCamera({ terrain }: { terrain: Terrain }) {
  const camera = useRef<THREE.PerspectiveCamera>(null);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const state = useRef(startingPoint());
  const look = useRef({ yaw: state.current.yaw, pitch: state.current.pitch });
  const height = useRef<number | null>(null);
  const seat = useRef<{ spot: SeatSpot; since: number } | null>(null);
  /** The eye moves smoothly while sitting down or getting up. */
  const eye = useRef<THREE.Vector3 | null>(null);
  const easing = useRef(false);

  useEffect(() => {
    walkControls.toggleSeat = () => {
      easing.current = true;
      wake();
      if (seat.current) {
        seat.current = null;
        return;
      }
      const w = state.current.walker;
      if (w.stair) return;
      const { yaw } = look.current;
      const spot = seatInFront(useStore.getState().project, w.floor, w, { x: -Math.sin(yaw), y: -Math.cos(yaw) }, itemDef);
      if (!spot) return;
      seat.current = { spot, since: performance.now() };
      // Face the way the seat does; lying down, look up at the ceiling.
      look.current = { yaw: yawOf(spot.facing), pitch: spot.spec.lie ? 1.2 : -0.08 };
    };
    return () => {
      walkControls.toggleSeat = () => {};
      useWalkHint.setState({ hint: '' });
      stopBalls();
    };
  }, []);

  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    const down = () => {
      dragging = true;
      // Pointer lock can be refused (e.g. in an iframe); dragging still looks around.
      Promise.resolve(el.requestPointerLock?.()).catch(() => {});
    };
    const up = () => (dragging = false);
    const moved = (e: MouseEvent) => {
      if (!dragging && document.pointerLockElement !== el) return;
      look.current.yaw -= e.movementX * 0.0023;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - e.movementY * 0.0023, -1.4, 1.4);
      wake(100);
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('mousemove', moved);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('mousemove', moved);
      if (document.pointerLockElement === el) document.exitPointerLock();
      // Remember the spot, so walking again carries on from here.
      useStore.getState().set({ walkedTo: { ...state.current.walker, ...look.current } });
    };
  }, [gl]);

  useFrame((_, dt) => {
    const c = camera.current;
    if (!c) return;
    const { project, floorIndex } = useStore.getState();
    const f = forwardInput();
    const s = sideInput();
    // A step gets you up.
    if ((f || s) && seat.current) {
      seat.current = null;
      easing.current = true;
    }
    const { yaw, pitch } = look.current;
    const from = state.current.walker;
    const step = Math.min(dt, 0.05);
    if ((f || s) && !easing.current) {
      const speed = (fastInput() ? 4.6 : 2.4) * step;
      const k = speed / Math.hypot(f, s);
      const delta = { x: (-Math.sin(yaw) * f + Math.cos(yaw) * s) * k, y: (-Math.cos(yaw) * f - Math.sin(yaw) * s) * k };
      state.current.walker = walk(project, state.current.walker, delta, itemDef);
      wake(100);
    }
    const w = state.current.walker;
    if (w.floor !== floorIndex) useStore.setState({ floorIndex: w.floor });
    const standing = walkerHeight(project, w, terrain, itemDef) + EYE;
    height.current = height.current === null ? standing : THREE.MathUtils.damp(height.current, standing, 14, dt);
    if (Math.abs(height.current - standing) > 0.002) wake(100);

    const sat = seat.current;
    const target = sat ? seatedEye(project, w.floor, sat.spot, terrain, (performance.now() - sat.since) / 1000) : new THREE.Vector3(w.x, height.current, w.y);
    if (sat?.spot.spec.swing) wake(100);
    if (!eye.current) eye.current = target.clone();
    if (easing.current) {
      eye.current.lerp(target, 1 - Math.exp(-8 * dt));
      if (eye.current.distanceTo(target) < 0.01) easing.current = false;
      wake(100);
    } else eye.current.copy(target);
    c.position.copy(eye.current);
    c.rotation.set(pitch, yaw, 0, 'YXZ');

    // Footballs: run into one to kick it.
    const velocity = { x: (w.x - from.x) / step, y: (w.y - from.y) / step };
    if (playBalls(step, scene, terrain, w.floor, w, velocity)) wake(100);

    const near = sat ? undefined : seatInFront(project, w.floor, w, { x: -Math.sin(yaw), y: -Math.cos(yaw) }, itemDef);
    const hint = sat
      ? sat.spot.spec.swing ? 'Space to get off the swing' : 'Space or a step to get up'
      : near ? `Space to ${near.spec.lie ? 'lie on' : 'sit on'} the ${near.spec.swing ? 'swing' : near.name.toLowerCase()}` : '';
    if (useWalkHint.getState().hint !== hint) useWalkHint.setState({ hint });
  });

  return <PerspectiveCamera ref={camera} makeDefault fov={68} near={0.05} far={5000} />;
}

export function Cameras({ terrain }: { terrain: Terrain }) {
  const view = useStore((s) => s.view);
  // A frame on any key press, so the cameras' frame loops see movement keys being held.
  useEffect(() => {
    const draw = () => wake();
    window.addEventListener('keydown', draw);
    return () => window.removeEventListener('keydown', draw);
  }, []);
  if (view === 'walk') return <WalkCamera terrain={terrain} />;
  return <BuildCamera key={view} plan={view === 'plan'} />;
}
