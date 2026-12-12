/**
 * Turns pointer input on the canvas into edits for the active tool. What is under
 * the pointer comes from `picking`, previews from `preview`, moving things from `drag`;
 * the edits themselves are in the model.
 */
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { add, dist, mul, projectOnSegment, v } from '../../model/geometry';
import { uid } from '../../model/id';
import { openingStyle } from '../../model/openings';
import { addRectangleRoom, drawWall, paintWallFace } from '../../model/edits';
import { makeRoof } from '../../model/roof';
import { paintRoom, roomFloorMaterial } from '../../model/rooms';
import { applyBrush } from '../../model/terrain';
import { lookOf } from '../../model/looks';
import type { Vec2 } from '../../model/types';
import { hostWall, wallSideAt } from '../../model/walls';
import { addStair, remove } from '../../store/actions';
import { useStore } from '../../store/store';
import { showGhost, useGhost } from '../ghost';
import { dragTo, startDrag, type Drag } from './drag';
import { activeFloor, createPicker, goToFloor, type Picker } from './picking';
import { cornerPoint, showPreview, unsnapped } from './preview';
import { wake } from '../render';

/** Pointer travel, in pixels, below which a press is a click rather than a drag. */
const CLICK = 5;
const st = () => useStore.getState();

/** Lay the floor finish in the room under the pointer. False when there is no room there. */
function layFloor(picker: Picker, material: string) {
  const room = picker.room();
  if (!room) return false;
  if (roomFloorMaterial(activeFloor(), room) !== material) st().commitFloor((f) => paintRoom(f, room, material));
  if (st().message) st().set({ message: '' });
  return true;
}

/** Eyedropper: copy the finish under the pointer into the paint tool, or a piece into the furnish tool. */
function sample(picker: Picker) {
  const s = st();
  const pick = picker.pick(true);
  const f = activeFloor();
  if (pick?.kind === 'item') {
    const item = f.items.find((i) => i.id === pick.id);
    if (item) return s.setTool({ type: 'item', catalogId: item.catalogId, variant: item.variant, look: lookOf(item) });
  }
  const wall = pick && (pick.kind === 'wall' || pick.kind === 'opening') ? hostWall(f, pick.id) : undefined;
  if (wall && pick) {
    const side = wallSideAt(wall, v(pick.point.x, pick.point.z));
    return s.setTool({ type: 'paint', target: 'wall', material: side > 0 ? wall.matA : wall.matB });
  }
  const room = picker.room();
  if (room) return s.setTool({ type: 'paint', target: 'floor', material: roomFloorMaterial(f, room) });
  s.set({ message: 'Point at a floor, wall or piece of furniture.' });
}

export function Controller() {
  const { gl, camera, scene } = useThree();

  useEffect(() => {
    const el = gl.domElement;
    const picker = createPicker(el, camera, scene);
    /** First corner of a wall, room or roof being drawn. */
    let start: Vec2 | null = null;
    let drag: Drag | null = null;
    let brushing = false;
    let flooring = false;
    let pressed: { x: number; y: number } | null = null;
    let last: PointerEvent | null = null;

    const hover = (e: PointerEvent) => showPreview(picker, start, unsnapped(e));
    const moved = (e: PointerEvent) => !!pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) >= CLICK;

    const stroke = () => {
      const at = picker.planPoint();
      if (!at) return;
      const b = st().brush;
      st().mutate((p) => ({ ...p, terrain: applyBrush(p.terrain, at, b.radius, b.mode, b.strength, b.cover, p.houseLevel) }));
    };

    const down = (e: PointerEvent) => {
      flush();
      pressed = { x: e.clientX, y: e.clientY };
      const s = st();
      if (s.view === 'walk' || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      picker.aim(e);
      hover(e);
      const tool = s.tool;
      const raw = picker.planPoint();
      const ghost = useGhost.getState().ghost;

      switch (tool.type) {
        case 'select': {
          const pick = picker.pick();
          if (!pick) return s.select(null);
          goToFloor(pick);
          s.select({ kind: pick.kind, id: pick.id });
          drag = startDrag(pick, picker.planPoint());
          return;
        }
        case 'wall': {
          if (!raw) return;
          const p = cornerPoint(raw, start, unsnapped(e));
          if (!start || dist(start, p) <= 0.2) {
            start = p;
            return;
          }
          const a = start;
          // Ending on an existing wall finishes the run.
          const joins = activeFloor().walls.some((w) => projectOnSegment(p, w.a, w.b).distance < 0.01);
          s.commitFloor((f) => drawWall(f, a, p));
          start = joins ? null : p;
          return;
        }
        case 'room':
        case 'roof':
          if (raw) start = cornerPoint(raw, null, unsnapped(e));
          return;
        case 'item':
          if (ghost?.type === 'item') s.commitFloor((f) => ({ ...f, items: [...f.items, { id: uid('i'), catalogId: ghost.catalogId, variant: ghost.variant, ...ghost.look, ...ghost.placement }] }));
          return;
        case 'opening':
          if (ghost?.type !== 'opening') return;
          {
            const style = openingStyle(ghost.style);
            const opening = { id: uid('o'), wallId: ghost.wall.id, kind: style.kind, style: style.id, offset: ghost.offset, width: style.width, height: style.height, sill: style.sill, flip: false };
            s.commitFloor((f) => ({ ...f, openings: [...f.openings, opening] }));
          }
          showGhost(null);
          return;
        case 'stair':
          if (ghost?.type === 'stair') addStair(ghost.stair);
          return;
        case 'paint': {
          if (tool.target === 'floor') {
            // Press and drag to lay the same finish through several rooms.
            flooring = true;
            if (!layFloor(picker, tool.material)) s.set({ message: 'No room here. Floors go inside walls that close into a loop; to pave outdoors use Garden → Surface.' });
            return;
          }
          const pick = picker.pick(true);
          if (!pick) return;
          goToFloor(pick);
          const wall = hostWall(activeFloor(), pick.id);
          if (wall) s.commitFloor((f) => paintWallFace(f, wall.id, wallSideAt(wall, v(pick.point.x, pick.point.z)), tool.material, e.shiftKey));
          return;
        }
        case 'dropper':
          return sample(picker);
        case 'terrain':
          s.checkpoint();
          brushing = true;
          stroke();
          return;
        case 'delete': {
          const pick = picker.pick();
          if (!pick) return;
          goToFloor(pick);
          remove(pick);
          return;
        }
      }
    };

    // Pointer moves are handled at most once a frame: a mouse can report them
    // far faster than a slow machine draws, and each one aims at the scene.
    let pending: PointerEvent | null = null;
    let frame = 0;
    const flush = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      const e = pending;
      pending = null;
      if (e) handleMove(e);
    };
    const move = (e: PointerEvent) => {
      pending = e;
      if (!frame) frame = requestAnimationFrame(flush);
    };

    const handleMove = (e: PointerEvent) => {
      last = e;
      if (st().view === 'walk') return;
      picker.aim(e);
      if (drag) {
        if (!drag.moved && !moved(e)) return;
        const at = picker.planPoint();
        if (!at) return;
        // One undo step for the whole drag.
        if (!drag.moved) st().checkpoint();
        drag.moved = true;
        dragTo(drag, at, unsnapped(e));
        return;
      }
      if (brushing) stroke();
      const tool = st().tool;
      if (flooring && tool.type === 'paint') layFloor(picker, tool.material);
      hover(e);
    };

    /** Finish a room or roof rectangle drawn from `start`. */
    const finishRectangle = (e: PointerEvent) => {
      const s = st();
      picker.aim(e);
      const raw = picker.planPoint();
      const a = start;
      if (!raw || !a) return;
      const b = cornerPoint(raw, null, unsnapped(e));
      if (s.tool.type === 'room') return s.commitFloor((f) => addRectangleRoom(f, a, b));
      if (Math.abs(a.x - b.x) <= 1 || Math.abs(a.y - b.y) <= 1) return;
      const roof = makeRoof(s.floorIndex, mul(add(a, b), 0.5), Math.abs(a.x - b.x) + 0.2, Math.abs(a.y - b.y) + 0.2);
      s.commit((p) => ({ ...p, roofs: [...p.roofs, roof] }));
      s.selectRoof(roof.id);
    };

    const up = (e: PointerEvent) => {
      flush();
      // The ground under a finished stroke may have moved things that cast shadows.
      if (brushing) wake(400, true);
      const s = st();
      // In walk mode the mouse only looks around; a stray right click must not leave it.
      if (e.button === 2 && pressed && !moved(e) && s.view !== 'walk') {
        // A right click without dragging cancels the current action.
        if (start) start = null;
        else s.setTool({ type: 'select' });
        showGhost(null);
      }
      if (e.button === 0 && start && (s.tool.type === 'room' || s.tool.type === 'roof')) {
        finishRectangle(e);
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
      if (e.code !== 'Escape') return;
      start = null;
      showGhost(null);
    };
    const unsubscribe = [
      useStore.subscribe((s, prev) => {
        if (s.tool === prev.tool && s.floorIndex === prev.floorIndex && s.view === prev.view) return;
        start = null;
        showGhost(null);
      }),
      // Turning or changing the stair to place updates its preview straight away.
      useGhost.subscribe((s, prev) => (s.rotation !== prev.rotation || s.stair !== prev.stair) && last && hover(last)),
    ];
    const listeners: [EventTarget, string, (e: any) => void][] = [
      [el, 'pointerdown', down],
      [el, 'pointermove', move],
      [el, 'pointerup', up],
      [el, 'pointerleave', leave],
      [el, 'contextmenu', menu],
      [window, 'keydown', cancel],
    ];
    for (const [target, type, fn] of listeners) target.addEventListener(type, fn);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe.forEach((u) => u());
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
    };
  }, [gl, camera, scene]);

  return null;
}
