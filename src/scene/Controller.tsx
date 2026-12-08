/** Turns pointer input on the canvas into edits for the active tool. */
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { itemDef } from '../catalog/catalog';
import { add, dist, dot, mul, projectOnSegment, snap, sub, v } from '../model/geometry';
import { uid } from '../model/id';
import { openingStyle } from '../model/openings';
import { placeItem } from '../model/placement';
import { findRooms, paintRoom, roomAt, roomFloorMaterial } from '../model/rooms';
import { quarterTurn, snapStair, stairProblem } from '../model/stairs';
import { makeRoof } from '../model/roof';
import { snapWallPoint } from '../model/snapping';
import { moveWallLine } from '../model/wallDrag';
import { applyBrush } from '../model/terrain';
import { floorElevation, WALL_HEIGHT, type Floor, type Stair, type Vec2, type Wall } from '../model/types';
import { addWall, fitOpening, nearestWall, wallNormal } from '../model/walls';
import { addStair, floorAbove, remove } from '../store/actions';
import { useStore, type Selection } from '../store/store';
import { showGhost, useGhost } from './ghost';

interface Pick extends Selection {
  floor: number;
  point: THREE.Vector3;
}

const WALL_PROTO = { thickness: 0.2, matA: 'plasterWhite', matB: 'siding' };
const INNER_PROTO = { thickness: 0.12, matA: 'plasterWhite', matB: 'plasterWhite' };
const activeFloor = (): Floor => {
  const s = useStore.getState();
  return s.project.floors[s.floorIndex];
};

/** Placement ignores the grid when snapping is off, or while Alt is held with snapping on. */
const unsnapped = (e: { altKey: boolean }) => e.altKey === useStore.getState().snapping;

function snapPoint(raw: Vec2, from: Vec2 | null, free: boolean): Vec2 {
  return free ? raw : snapWallPoint(activeFloor().walls, raw, from);
}

/** Walls drawn inside an existing room are thin partitions. */
function protoFor(floor: Floor, a: Vec2, b: Vec2) {
  return roomAt(findRooms(floor.walls), mul(add(a, b), 0.5)) ? INNER_PROTO : WALL_PROTO;
}

function addRectangle(floor: Floor, a: Vec2, b: Vec2): Floor {
  const lo = v(Math.min(a.x, b.x), Math.min(a.y, b.y));
  const hi = v(Math.max(a.x, b.x), Math.max(a.y, b.y));
  if (hi.x - lo.x < 0.8 || hi.y - lo.y < 0.8) return floor;
  const corners = [lo, v(hi.x, lo.y), hi, v(lo.x, hi.y)];
  return corners.reduce((f, p, i) => addWall(f, p, corners[(i + 1) % 4], protoFor(floor, p, corners[(i + 1) % 4])), floor);
}

function paintWall(wall: Wall, at: Vec2, material: string, wholeRoom: boolean) {
  const side = dot(sub(at, projectOnSegment(at, wall.a, wall.b).point), wallNormal(wall)) >= 0 ? 1 : -1;
  const probe = add(projectOnSegment(at, wall.a, wall.b).point, mul(wallNormal(wall), side * (wall.thickness / 2 + 0.08)));
  useStore.getState().commitFloor((f) => {
    const room = wholeRoom ? roomAt(findRooms(f.walls), probe) : undefined;
    return {
      ...f,
      walls: f.walls.map((w) => {
        if (!room) return w.id === wall.id ? { ...w, [side > 0 ? 'matA' : 'matB']: material } : w;
        const m = mul(add(w.a, w.b), 0.5);
        const faces = (s: number) => !!roomAt([room], add(m, mul(wallNormal(w), s * (w.thickness / 2 + 0.08))));
        return faces(1) ? { ...w, matA: material } : faces(-1) ? { ...w, matB: material } : w;
      }),
    };
  });
}

export function Controller() {
  const { gl, camera, scene } = useThree();

  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    let start: Vec2 | null = null;
    let drag: { pick: Pick; offset: Vec2; moved: boolean; from?: Vec2; base?: Floor } | null = null;
    let brushing = false;
    let flooring = false;
    let pressed: { x: number; y: number; button: number } | null = null;
    let last: PointerEvent | null = null;

    const aim = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    };

    /** Point under the cursor on the active floor, or on the terrain outdoors. */
    const planPoint = (): Vec2 | null => {
      const { floorIndex } = useStore.getState();
      const hit = new THREE.Vector3();
      const flat = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorElevation(floorIndex)), hit) ? v(hit.x, hit.z) : null;
      if (floorIndex !== 0 || (flat && roomAt(findRooms(activeFloor().walls), flat))) return flat;
      const terrain = scene.getObjectByName('terrain');
      const t = terrain && ray.intersectObject(terrain)[0];
      return t ? v(t.point.x, t.point.z) : flat;
    };

    const pickAt = (skipRoofs = false): Pick | null => {
      for (const hit of ray.intersectObjects(scene.children, true)) {
        let found: Omit<Pick, 'point'> | undefined;
        let visible = true;
        for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
          visible &&= o.visible;
          // The innermost tag wins, so a door is picked before its wall.
          found ??= o.userData.pick;
        }
        if (visible && found && !(skipRoofs && found.kind === 'roof')) return { ...found, point: hit.point };
        if (visible && hit.object.name === 'terrain') return null;
      }
      return null;
    };

    /** Room under the cursor on the active floor, ignoring anything standing on it. */
    const roomUnder = () => {
      const hit = new THREE.Vector3();
      const level = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorElevation(useStore.getState().floorIndex));
      return ray.ray.intersectPlane(level, hit) ? roomAt(findRooms(activeFloor().walls), v(hit.x, hit.z)) : undefined;
    };

    const layFloor = (material: string) => {
      const room = roomUnder();
      if (!room) return false;
      const s = useStore.getState();
      if (roomFloorMaterial(activeFloor(), room) !== material) s.commitFloor((f) => paintRoom(f, room, material));
      if (s.message) s.set({ message: '' });
      return true;
    };

    /** Eyedropper: copy the finish under the cursor into the paint tool, or a piece into the furnish tool. */
    const sample = (e: PointerEvent) => {
      const s = useStore.getState();
      const pick = pickAt(true);
      const f = activeFloor();
      if (pick?.kind === 'item') {
        const item = f.items.find((i) => i.id === pick.id);
        if (item) return s.setTool({ type: 'item', catalogId: item.catalogId, variant: item.variant });
      }
      if (pick && (pick.kind === 'wall' || pick.kind === 'opening')) {
        const opening = f.openings.find((o) => o.id === pick.id);
        const wall = f.walls.find((w) => w.id === (opening?.wallId ?? pick.id));
        if (wall) {
          const at = v(pick.point.x, pick.point.z);
          const side = dot(sub(at, projectOnSegment(at, wall.a, wall.b).point), wallNormal(wall)) >= 0;
          return s.setTool({ type: 'paint', target: 'wall', material: side ? wall.matA : wall.matB });
        }
      }
      const room = roomUnder();
      if (room) return s.setTool({ type: 'paint', target: 'floor', material: roomFloorMaterial(f, room) });
      s.set({ message: 'Point at a floor, wall or piece of furniture.' });
      void e;
    };

    const hover = (e: PointerEvent) => {
      const s = useStore.getState();
      const tool = s.tool;
      const raw = planPoint();
      if (!raw) return showGhost(null);
      const free = unsnapped(e);
      const floor = activeFloor();
      if (tool.type === 'wall') {
        const p = snapPoint(raw, start, free);
        showGhost(start ? { type: 'segment', a: start, b: p } : { type: 'cursor', at: p });
      } else if (tool.type === 'room' || tool.type === 'roof') {
        const p = snapPoint(raw, null, free);
        showGhost(start ? { type: 'rect', a: start, b: p } : { type: 'cursor', at: p });
      } else if (tool.type === 'item') {
        const def = itemDef(tool.catalogId)!;
        const at = def.mount === 'wall' ? wallAim() ?? raw : raw;
        const placement = placeItem(floor, def, itemDef, at, useGhost.getState().rotation, { free, ceiling: WALL_HEIGHT });
        showGhost(placement ? { type: 'item', catalogId: def.id, variant: tool.variant, placement } : null);
      } else if (tool.type === 'opening') {
        const style = openingStyle(tool.style);
        const at = wallAim() ?? raw;
        const near = nearestWall(floor.walls, at, 0.7);
        const offset = near && fitOpening(floor, near.wall, free ? near.offset : snap(near.offset, 0.1), style.width);
        showGhost(near && offset != null ? { type: 'opening', wall: near.wall, offset, style: style.id } : null);
      } else if (tool.type === 'stair') {
        const { rotation, stair: draft } = useGhost.getState();
        let stair: Stair = { ...draft, id: 'ghost', x: snap(raw.x, 0.1), y: snap(raw.y, 0.1), rot: quarterTurn(rotation, 0), material: 'oak' };
        if (!free) stair = snapStair(floor, stair);
        showGhost({ type: 'stair', stair, problem: stairProblem(floor, floorAbove(s.project, s.floorIndex), stair) });
      } else if (tool.type === 'paint' && tool.target === 'floor') {
        const room = roomUnder();
        showGhost(room ? { type: 'area', polygon: room.polygon } : null);
      } else if (tool.type === 'terrain') {
        showGhost({ type: 'brush', at: raw, radius: s.brush.radius });
      } else showGhost(null);
    };

    /** Plan position of the wall under the cursor, so walls can be targeted on their face. */
    const wallAim = (): Vec2 | null => {
      const p = pickAt(true);
      return p && (p.kind === 'wall' || p.kind === 'opening') ? v(p.point.x, p.point.z) : null;
    };

    const stroke = () => {
      const s = useStore.getState();
      const at = planPoint();
      if (!at) return;
      const b = s.brush;
      s.mutate((p) => ({ ...p, terrain: applyBrush(p.terrain, at, b.radius, b.mode, b.strength, b.cover) }));
    };

    const down = (e: PointerEvent) => {
      pressed = { x: e.clientX, y: e.clientY, button: e.button };
      const s = useStore.getState();
      if (s.view === 'walk' || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      aim(e);
      hover(e);
      const tool = s.tool;
      const raw = planPoint();
      const ghost = useGhost.getState().ghost;

      if (tool.type === 'select') {
        const pick = pickAt();
        if (!pick) return s.select(null);
        if (pick.floor !== s.floorIndex) useStore.setState({ floorIndex: pick.floor });
        s.select({ kind: pick.kind, id: pick.id });
        const f = useStore.getState().project.floors[pick.floor];
        const target = pick.kind === 'item' ? f.items.find((i) => i.id === pick.id) : pick.kind === 'stair' ? f.stairs.find((i) => i.id === pick.id) : pick.kind === 'roof' ? s.project.roofs.find((r) => r.id === pick.id) : pick.kind === 'opening' ? v(0, 0) : null;
        const at = planPoint();
        if (target && at) drag = { pick, offset: pick.kind === 'opening' ? v(0, 0) : sub(target, at), moved: false };
        // Walls slide sideways, taking the walls joined to them along.
        if (pick.kind === 'wall' && at) drag = { pick, offset: v(0, 0), moved: false, from: at, base: f };
      } else if (tool.type === 'wall' && raw) {
        const p = snapPoint(raw, start, unsnapped(e));
        if (start && dist(start, p) > 0.2) {
          const a = start;
          const joins = activeFloor().walls.some((w) => projectOnSegment(p, w.a, w.b).distance < 0.01);
          s.commitFloor((f) => addWall(f, a, p, protoFor(f, a, p)));
          start = joins ? null : p;
        } else start = p;
      } else if ((tool.type === 'room' || tool.type === 'roof') && raw) {
        start = snapPoint(raw, null, unsnapped(e));
      } else if (tool.type === 'item' && ghost?.type === 'item') {
        s.commitFloor((f) => ({ ...f, items: [...f.items, { id: uid('i'), catalogId: ghost.catalogId, variant: ghost.variant, ...ghost.placement }] }));
      } else if (tool.type === 'opening' && ghost?.type === 'opening') {
        const st = openingStyle(ghost.style);
        s.commitFloor((f) => ({ ...f, openings: [...f.openings, { id: uid('o'), wallId: ghost.wall.id, kind: st.kind, style: st.id, offset: ghost.offset, width: st.width, height: st.height, sill: st.sill, flip: false }] }));
        showGhost(null);
      } else if (tool.type === 'stair' && ghost?.type === 'stair') {
        addStair(ghost.stair);
      } else if (tool.type === 'paint' && tool.target === 'floor') {
        // Press and drag to lay the same finish through several rooms.
        flooring = true;
        if (!layFloor(tool.material)) s.set({ message: 'No room here. Floors go inside walls that close into a loop; to pave outdoors use Garden → Surface.' });
      } else if (tool.type === 'paint') {
        const pick = pickAt(true);
        if (!pick) return;
        if (pick.floor !== s.floorIndex) useStore.setState({ floorIndex: pick.floor });
        const f = activeFloor();
        const opening = f.openings.find((o) => o.id === pick.id);
        const wall = f.walls.find((w) => w.id === (opening?.wallId ?? pick.id));
        if (wall) paintWall(wall, v(pick.point.x, pick.point.z), tool.material, e.shiftKey);
      } else if (tool.type === 'dropper') {
        sample(e);
      } else if (tool.type === 'terrain') {
        s.checkpoint();
        brushing = true;
        stroke();
      } else if (tool.type === 'delete') {
        const pick = pickAt();
        if (!pick) return;
        if (pick.floor !== s.floorIndex) useStore.setState({ floorIndex: pick.floor });
        remove(pick);
      }
    };

    const move = (e: PointerEvent) => {
      last = e;
      const s = useStore.getState();
      if (s.view === 'walk') return;
      aim(e);
      if (drag) {
        if (!drag.moved && pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 5) return;
        const at = planPoint();
        if (!at) return;
        if (!drag.moved) s.checkpoint();
        drag.moved = true;
        const { kind, id } = drag.pick;
        const p = add(at, drag.offset);
        const place = <T extends { id: string; x: number; y: number }>(list: T[]) => list.map((x) => (x.id === id ? { ...x, x: snap(p.x, 0.05), y: snap(p.y, 0.05) } : x));
        if (kind === 'stair') {
          const upper = floorAbove(useStore.getState().project, useStore.getState().floorIndex);
          s.mutateFloor((f) => {
            const old = f.stairs.find((x) => x.id === id);
            if (!old) return f;
            let next = { ...old, x: snap(p.x, 0.05), y: snap(p.y, 0.05) };
            if (!unsnapped(e)) next = snapStair(f, next);
            // A stair that fits is never dragged somewhere it does not.
            if (stairProblem(f, upper, next) && !stairProblem(f, upper, old)) return f;
            return { ...f, stairs: f.stairs.map((x) => (x.id === id ? next : x)) };
          });
        }
        if (kind === 'wall' && drag.base && drag.from) {
          const base = drag.base;
          const wall = base.walls.find((w) => w.id === id);
          if (wall) {
            const n = wallNormal(wall);
            let offset = dot(sub(at, drag.from), n);
            if (!unsnapped(e)) {
              // Square walls land on the grid; slanted ones move in 5 cm steps.
              const axis = Math.abs(n.x) > 0.999 ? 'x' : Math.abs(n.y) > 0.999 ? 'y' : null;
              offset = axis ? (snap(wall.a[axis] + offset * n[axis], 0.25) - wall.a[axis]) * n[axis] : snap(offset, 0.05);
            }
            s.mutateFloor((f) => {
              const next = moveWallLine(base, id, offset);
              return next === base && offset ? f : next;
            });
          }
        }
        if (kind === 'roof') s.mutate((pr) => ({ ...pr, roofs: place(pr.roofs) }));
        if (kind === 'item') {
          s.mutateFloor((f) => ({
            ...f,
            items: f.items.map((i) => {
              const def = i.id === id ? itemDef(i.catalogId) : undefined;
              if (!def) return i;
              const next = placeItem(f, def, itemDef, p, i.rot, { free: unsnapped(e), ignoreId: id, ceiling: WALL_HEIGHT });
              return next ? { ...i, ...next, elevation: def.mount === 'wall' ? i.elevation : next.elevation } : i;
            }),
          }));
        }
        if (kind === 'opening') {
          const near = nearestWall(activeFloor().walls, at, 0.8);
          if (near) {
            s.mutateFloor((f) => {
              const o = f.openings.find((x) => x.id === id);
              const offset = o && fitOpening(f, near.wall, snap(near.offset, 0.05), o.width, id);
              return offset == null ? f : { ...f, openings: f.openings.map((x) => (x.id === id ? { ...x, wallId: near.wall.id, offset } : x)) };
            });
          }
        }
        return;
      }
      if (brushing) stroke();
      const held = useStore.getState().tool;
      if (flooring && held.type === 'paint') layFloor(held.material);
      hover(e);
    };

    const up = (e: PointerEvent) => {
      const s = useStore.getState();
      if (e.button === 2 && pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 5) {
        // A right click without dragging cancels the current action.
        if (start) start = null;
        else s.setTool({ type: 'select' });
        showGhost(null);
      }
      if (e.button === 0 && start && (s.tool.type === 'room' || s.tool.type === 'roof')) {
        aim(e);
        const raw = planPoint();
        if (raw) {
          const a = start;
          const b = snapPoint(raw, null, unsnapped(e));
          if (s.tool.type === 'room') s.commitFloor((f) => addRectangle(f, a, b));
          else if (Math.abs(a.x - b.x) > 1 && Math.abs(a.y - b.y) > 1) {
            const roof = makeRoof(s.floorIndex, mul(add(a, b), 0.5), Math.abs(a.x - b.x) + 0.2, Math.abs(a.y - b.y) + 0.2);
            s.commit((p) => ({ ...p, roofs: [...p.roofs, roof] }));
            useStore.setState({ tool: { type: 'select' }, exterior: true, selection: { kind: 'roof', id: roof.id } });
          }
        }
        start = null;
        showGhost(null);
      }
      drag = null;
      brushing = false;
      flooring = false;
      pressed = null;
    };

    const leave = () => !pressed && showGhost(null);
    const menu = (e: Event) => e.preventDefault();
    const cancel = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        start = null;
        showGhost(null);
      }
    };
    const unsubscribe = [
      useStore.subscribe((s, prev) => {
        if (s.tool !== prev.tool || s.floorIndex !== prev.floorIndex || s.view !== prev.view) {
          start = null;
          showGhost(null);
        }
      }),
      useGhost.subscribe((s, prev) => (s.rotation !== prev.rotation || s.stair !== prev.stair) && last && hover(last)),
    ];
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('contextmenu', menu);
    window.addEventListener('keydown', cancel);
    return () => {
      unsubscribe.forEach((u) => u());
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('contextmenu', menu);
      window.removeEventListener('keydown', cancel);
    };
  }, [gl, camera, scene]);

  return null;
}
