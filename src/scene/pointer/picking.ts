/** What the pointer is over: plan points on the active floor or the terrain, and tagged objects. */
import * as THREE from 'three';
import { v } from '../../model/geometry';
import { findRooms, roomAt } from '../../model/rooms';
import { floorElevation, type Floor, type Vec2 } from '../../model/types';
import { useStore, type Selection } from '../../store/store';

/** A tagged object under the pointer: what it is, which floor, and where it was hit. */
export interface Pick extends Selection {
  floor: number;
  point: THREE.Vector3;
}

export const activeFloor = (): Floor => {
  const s = useStore.getState();
  return s.project.floors[s.floorIndex];
};

export type Picker = ReturnType<typeof createPicker>;

/**
 * Hits on visible objects, nearest first. Hidden subtrees (other floors,
 * cut-away walls) and anything tagged `noPick`, such as the land beyond the
 * plot, are not tested at all.
 */
function intersectVisible(ray: THREE.Raycaster, root: THREE.Object3D, out: THREE.Intersection[] = []) {
  if (!root.visible || root.userData.noPick) return out;
  if (root.layers.test(ray.layers)) root.raycast(ray, out);
  for (const child of root.children) intersectVisible(ray, child, out);
  return out;
}

export function createPicker(el: HTMLElement, camera: THREE.Camera, scene: THREE.Scene) {
  const ray = new THREE.Raycaster();
  const up = new THREE.Vector3(0, 1, 0);

  /** Point on the active floor's level under the pointer. */
  const level = (): Vec2 | null => {
    const hit = new THREE.Vector3();
    const plane = new THREE.Plane(up, -floorElevation(useStore.getState().floorIndex));
    return ray.ray.intersectPlane(plane, hit) ? v(hit.x, hit.z) : null;
  };

  const picker = {
    /** Aim at the pointer's position; every other query uses the last aim. */
    aim(e: { clientX: number; clientY: number }) {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    },

    /** Point under the pointer on the active floor, or on the terrain outdoors. */
    planPoint(): Vec2 | null {
      const flat = level();
      if (useStore.getState().floorIndex !== 0 || (flat && roomAt(findRooms(activeFloor().walls), flat))) return flat;
      const terrain = scene.getObjectByName('terrain');
      const t = terrain && ray.intersectObject(terrain)[0];
      return t ? v(t.point.x, t.point.z) : flat;
    },

    /** The nearest visible tagged object; the innermost tag wins, so a door is picked before its wall. */
    pick(skipRoofs = false): Pick | null {
      for (const hit of intersectVisible(ray, scene).sort((a, b) => a.distance - b.distance)) {
        let found: Omit<Pick, 'point'> | undefined;
        for (let o: THREE.Object3D | null = hit.object; o && !found; o = o.parent) found = o.userData.pick;
        if (found && !(skipRoofs && found.kind === 'roof')) return { ...found, point: hit.point };
        if (hit.object.name === 'terrain') return null;
      }
      return null;
    },

    /** Room under the pointer on the active floor, ignoring anything standing in it. */
    room() {
      const p = level();
      return p ? roomAt(findRooms(activeFloor().walls), p) : undefined;
    },

    /** Plan position on the face of the wall under the pointer, so walls can be aimed at in 3D. */
    wallPoint(): Vec2 | null {
      const p = picker.pick(true);
      return p && (p.kind === 'wall' || p.kind === 'opening') ? v(p.point.x, p.point.z) : null;
    },
  };
  return picker;
}

/** Picking something on another floor makes that floor active. */
export function goToFloor(pick: Pick) {
  if (pick.floor !== useStore.getState().floorIndex) useStore.setState({ floorIndex: pick.floor });
}
