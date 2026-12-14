import * as THREE from 'three';
import { layoutKey } from '../model/looks';
import { surface } from './materials';
import type { Layout } from '../model/types';

export const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'emissiveMap', 'alphaMap'] as const;
type Mapped = THREE.MeshStandardMaterial & Partial<Record<(typeof MAPS)[number], THREE.Texture | null>>;

/** Whether a material has a texture that a layout can move. */
export const isTextured = (m: THREE.Material) => MAPS.some((k) => (m as Mapped)[k]);

const laid = new Map<string, THREE.Material>();
const laidTextures = new Map<string, THREE.Texture>();
/**
 * The material with its textures resized, turned, shifted and repeated as the
 * layout says. Copies of a texture share its picture, so the picture is sent
 * to the graphics card once whatever the layout.
 */
export function laidOut(m: THREE.Material, l: Layout): THREE.Material {
  const key = `${m.uuid}|${layoutKey(l)}`;
  let out = laid.get(key);
  if (out) return out;
  out = m.clone();
  out.userData = m.userData;
  const size = l.size ?? 1;
  const once = l.repeat === 'once';
  const wrapping = once ? THREE.ClampToEdgeWrapping : l.repeat === 'mirror' ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  for (const k of MAPS) {
    const t = (m as Mapped)[k];
    if (!t) continue;
    const tKey = `${t.uuid}|${layoutKey(l)}`;
    let copy = laidTextures.get(tKey);
    if (!copy) {
      copy = t.clone();
      copy.wrapS = copy.wrapT = wrapping;
      if (once) copy.repeat.set(1 / size, 1 / size);
      else copy.repeat.copy(t.repeat).divideScalar(size);
      // Once is turned and sized about the middle of each face; repeats about their corner.
      copy.center.set(once ? 0.5 : 0, once ? 0.5 : 0);
      copy.rotation = ((l.turn ?? 0) * Math.PI) / 180;
      // The offset is counted in repeats of the texture, as the shift is.
      copy.offset.set(-(l.shift?.[0] ?? 0), -(l.shift?.[1] ?? 0));
      copy.needsUpdate = true;
      laidTextures.set(tKey, copy);
    }
    (out as Mapped)[k] = copy;
  }
  laid.set(key, out);
  return out;
}

/**
 * A wall or floor finish laid out as the layout says. Walls and floors repeat
 * their textures; `once` is treated as repeating, as they have no single
 * side for a picture to cover.
 */
export function laidSurface(id: string, tint?: string, layout?: Layout): THREE.Material {
  const m = surface(id, tint);
  if (!layout) return m;
  const { repeat, ...rest } = layout;
  return laidOut(m, repeat === 'once' ? rest : layout);
}
