/**
 * Textures made from the person's own pictures (library/pictures.ts). The
 * library tells this module which pictures there are; models ask it for a
 * material by picture id, and get nothing for a picture that is gone.
 */
import * as THREE from 'three';

export interface PictureSource {
  id: string;
  /** Metres covered across. */
  size: number;
  width: number;
  height: number;
  /** Where the browser can load the image from. */
  url: string;
}

interface Known extends PictureSource {
  texture: THREE.Texture;
}
const known = new Map<string, Known>();
const materials = new Map<string, THREE.MeshStandardMaterial>();
let onLoad = () => {};

/** Call `fn` when a picture has loaded and the scene should draw again. */
export const whenPictureLoads = (fn: () => void) => (onLoad = fn);

function textureOf(p: PictureSource) {
  // Outside a browser (tests) there is nothing to load the image with.
  const texture = typeof document === 'undefined' ? new THREE.Texture() : new THREE.TextureLoader().load(p.url, () => onLoad());
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  // UVs are in metres: one repeat is `size` across and as tall as the picture's shape makes it.
  texture.repeat.set(1 / p.size, 1 / ((p.size * p.height) / p.width));
  return texture;
}

/** Bring the textures in line with the pictures there are now. */
export function setPictures(list: PictureSource[]) {
  const next = new Map(list.map((p) => [p.id, p]));
  for (const [id, k] of known) {
    const p = next.get(id);
    if (p && p.url === k.url && p.size === k.size) continue;
    // Changed or gone: what was made from it is let go.
    k.texture.dispose();
    known.delete(id);
    for (const [key, m] of materials) if (key.startsWith(`${id}|`)) {
      m.dispose();
      materials.delete(key);
    }
  }
  for (const p of list) if (!known.has(p.id)) known.set(p.id, { ...p, texture: textureOf(p) });
}

export const hasPicture = (id: string) => known.has(id);

/** A surface showing the picture, tinted by `color` (white shows it as it is). */
export function pictureMaterial(id: string, color: string): THREE.MeshStandardMaterial | undefined {
  const p = known.get(id);
  if (!p) return undefined;
  const key = `${id}|${color}`;
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, map: p.texture, roughness: 0.8 });
    m.userData.made = { kind: 'pattern', color };
    materials.set(key, m);
  }
  return m;
}
