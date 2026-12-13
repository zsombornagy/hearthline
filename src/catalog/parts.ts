/**
 * The parts of a piece of furniture that can be coloured and textured one by
 * one, such as a sofa's cushions, its arms or its wooden feet.
 *
 * Models do not declare their parts. Each is built twice, in two different
 * colours; a mesh that changed takes the piece's own colour, and the rest are
 * told apart by what the kit says they are made of (`Made`). Materials made
 * outside the kit, such as screens and pool water, are not parts.
 */
import * as THREE from 'three';
import { pictureOf } from '../library/pictures';
import { pictureMaterial } from '../materials/pictures';
import { layoutKey } from '../model/looks';
import type { ItemPart, Layout } from '../model/types';
import { colouredModels, meshesOf, type Model } from './coloured';
import { ceramic, fabric, glass, glowing, matte, metal, painted, patterned, pile, recoloured, twoSided, wood, type Made } from './kit';

interface Finish {
  id: string;
  name: string;
  /** Roughly how it looks, for its button. */
  css: string;
  make: (color: string) => THREE.Material;
}

const cloth = (id: string) => (color: string) => patterned(id, color, 0.96);

/** The surfaces any part can be given. Their ids are saved in houses. */
export const FINISHES: Finish[] = [
  { id: 'plain', name: 'Smooth', css: '#b9b4aa', make: (c) => matte(c, 0.6) },
  { id: 'gloss', name: 'Glossy', css: 'linear-gradient(135deg, #fff 0 18%, #a9a49a 40%)', make: ceramic },
  { id: 'painted', name: 'Painted', css: 'linear-gradient(#c9c4ba, #a9a49a)', make: (c) => painted(c) },
  { id: 'wood', name: 'Wood', css: 'repeating-linear-gradient(4deg, #b48d62 0 4px, #9d7850 5px 7px)', make: (c) => wood(c) },
  { id: 'metal', name: 'Metal', css: 'linear-gradient(120deg, #777 0, #eee 45%, #888 60%, #ccc)', make: (c) => metal(c) },
  { id: 'fabric', name: 'Fabric', css: 'repeating-conic-gradient(#b5afa3 0 25%, #a29c90 0 50%) 0 0 / 4px 4px', make: fabric },
  { id: 'plush', name: 'Plush', css: 'radial-gradient(#c9c2b5 20%, #a59e91) 0 0 / 5px 5px', make: pile },
  { id: 'leather', name: 'Leather', css: 'radial-gradient(circle at 35% 30%, #b07a52, #7a4d31)', make: (c) => patterned('leather', c, 0.5) },
  { id: 'wicker', name: 'Wicker', css: 'repeating-conic-gradient(#c8a671 0 25%, #8f6f43 0 50%) 0 0 / 10px 10px', make: (c) => patterned('wicker', c, 0.85) },
  { id: 'marble', name: 'Marble', css: 'linear-gradient(115deg, #eee 40%, #a7a5a6 46%, #eee 52% 70%, #bbb 74%, #eee 80%)', make: (c) => patterned('marbleSlab', c, 0.18) },
  { id: 'stripes', name: 'Stripes', css: 'repeating-linear-gradient(90deg, #cfc9bd 0 6px, #7b766c 6px 12px)', make: cloth('clothStripes') },
  { id: 'checks', name: 'Checks', css: 'repeating-conic-gradient(#cfc9bd 0 25%, #7b766c 0 50%) 0 0 / 12px 12px', make: cloth('clothChecks') },
  { id: 'dots', name: 'Dots', css: 'radial-gradient(#7b766c 32%, #cfc9bd 36%) 0 0 / 10px 10px', make: cloth('clothDots') },
  { id: 'stars', name: 'Stars', css: '#cfc9bd', make: cloth('clothStars') },
  { id: 'glass', name: 'Glass', css: 'linear-gradient(135deg, #cfe4ea88, #cfe4ea22)', make: glass },
  { id: 'glow', name: 'Glowing', css: 'radial-gradient(#fff, #ffd9a0 50%, #c98f4a)', make: glowing },
];
const finishes = new Map(FINISHES.map((f) => [f.id, f]));

/**
 * A finish by id: one of the list, or one of the person's own pictures
 * (`picture:<id>`); undefined when there is no such finish, or the picture is gone.
 */
function finishOf(id: string | undefined): Finish | undefined {
  const picture = pictureOf(id);
  if (!picture) return finishes.get(id ?? '');
  const material = pictureMaterial(picture, '#ffffff');
  return material && { id: id!, name: 'Picture', css: '', make: (c) => pictureMaterial(picture, c)! };
}

/** What each kind of kit material is called, and which finish it already has. */
const KINDS: Record<Made['kind'], { name: string; finish?: string }> = {
  plain: { name: 'Smooth', finish: 'plain' },
  gloss: { name: 'Glossy', finish: 'gloss' },
  painted: { name: 'Painted', finish: 'painted' },
  wood: { name: 'Wood', finish: 'wood' },
  metal: { name: 'Metal', finish: 'metal' },
  fabric: { name: 'Fabric', finish: 'fabric' },
  pile: { name: 'Plush', finish: 'plush' },
  stone: { name: 'Stone', finish: 'marble' },
  glass: { name: 'Glass', finish: 'glass' },
  glow: { name: 'Light', finish: 'glow' },
  leaf: { name: 'Leaves' },
  pattern: { name: 'Patterned' },
};

const madeOf = (o: THREE.Mesh): Made | undefined => (Array.isArray(o.material) ? undefined : o.material.userData.made);

/** Two colours no model uses itself. */
const PROBES = ['#5b3c71', '#92b417'];
/** Pieces of one shape smaller than this share of the whole model are not parts of their own. */
const MIN_SHARE = 0.04;

interface Labels {
  /** The part each mesh belongs to, in the order they are built. */
  ids: (string | undefined)[];
  names: Map<string, string>;
}
const labels = new Map<string, Labels>();

const area = (s: THREE.Vector3) => s.x * s.y + s.y * s.z + s.x * s.z;
const boxOf = (o: THREE.Mesh) => new THREE.Box3().setFromObject(o);
/** Width, height and depth of a mesh before it is turned, smallest first, in centimetres. */
function shapeOf(o: THREE.Mesh) {
  o.geometry.computeBoundingBox();
  const s = o.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(o.scale);
  return [s.x, s.y, s.z].map((n) => Math.round(Math.abs(n) * 100)).sort((x, y) => x - y).join('x');
}

/** A plain word for pieces of one shape, from where they are on the model; undefined when nothing fits. */
function roleOf(boxes: THREE.Box3[], whole: THREE.Box3, soft: boolean): string | undefined {
  const all = whole.getSize(new THREE.Vector3());
  const mid = whole.getCenter(new THREE.Vector3());
  const sizes = boxes.map((b) => b.getSize(new THREE.Vector3()));
  const at = boxes.map((b) => b.getCenter(new THREE.Vector3()));
  const every = (test: (s: THREE.Vector3, c: THREE.Vector3, b: THREE.Box3) => boolean) => boxes.every((b, i) => test(sizes[i], at[i], b));
  const onFloor = every((_, __, b) => b.min.y < whole.min.y + 0.04);
  if (boxes.length > 1 && onFloor && every((s) => Math.max(s.x, s.z) < 0.3 * Math.max(all.x, all.z) && (s.y > 1.5 * Math.min(s.x, s.z) || s.y < 0.2 * all.y))) return 'Legs';
  if (every((s) => s.y < 0.35 * Math.min(s.x, s.z) && s.x * s.z > 0.45 * all.x * all.z)) {
    if (every((_, __, b) => b.max.y > whole.max.y - 0.12 * all.y)) return 'Top';
    if (onFloor) return 'Base';
  }
  if (every((s, c) => s.z < 0.45 * s.x && s.z < 0.6 * s.y && s.x > 0.6 * all.x && c.z < mid.z - 0.2 * all.z)) return 'Back';
  if (boxes.length === 2 && every((s, c) => s.x < 0.3 * all.x && s.z > 0.5 * all.z && Math.abs(c.x - mid.x) > 0.3 * all.x)) return soft ? 'Arms' : 'Sides';
  if (soft && boxes.length > 1) return 'Cushions';
  return undefined;
}

/**
 * Meshes are first told apart by material, then the bigger ones by shape, so
 * a table's top and its legs are two parts though both are the same wood.
 * Ids are saved in houses, so they are made from the material, colour and
 * size in centimetres (`wood-main-4x95x180`, where `main` is the piece's own
 * colour) and survive changes elsewhere in the model.
 */
export function partLabels(def: Model): Labels {
  let result = labels.get(def.id);
  if (result) return result;
  const [a, b] = PROBES.map((c) => def.build(c));
  a.updateMatrixWorld(true);
  const meshes = meshesOf(a);
  const other = meshesOf(b).map(madeOf);
  const own = new Map<string, string>();
  const count = new Map<string, number>();
  const ids = meshes.map((o, i) => {
    const made = madeOf(o);
    if (!made) return undefined;
    if (made.color === other[i]?.color) return `${made.kind}-${made.color.replace('#', '')}`;
    // Shades worked out from the piece's colour are parts of their own.
    const key = `${made.kind}${made.color}`;
    if (!own.has(key)) {
      const n = (count.get(made.kind) ?? 0) + 1;
      count.set(made.kind, n);
      own.set(key, `${made.kind}-main${n > 1 ? n : ''}`);
    }
    return own.get(key);
  });

  const boxes = meshes.map(boxOf);
  const sizes = boxes.map((x) => area(x.getSize(new THREE.Vector3())));
  const total = sizes.reduce((x, y) => x + y, 0);
  const whole = boxes.reduce((x, y) => x.union(y), new THREE.Box3());
  const names = new Map<string, string>();
  for (const id of new Set(ids)) {
    if (!id) continue;
    const shapes = new Map<string, number[]>();
    meshes.forEach((o, i) => {
      if (ids[i] !== id || o instanceof THREE.InstancedMesh) return;
      const shape = shapeOf(o);
      shapes.set(shape, [...(shapes.get(shape) ?? []), i]);
    });
    if (!shapes.size) continue;
    const soft = /^(fabric|pile)/.test(id);
    const share = (list: number[]) => list.reduce((x, i) => x + sizes[i], 0) / total;
    for (const [shape, list] of shapes) {
      if (shapes.size > 1 && share(list) < MIN_SHARE) continue;
      const part = shapes.size > 1 ? `${id}-${shape}` : id;
      for (const i of list) ids[i] = part;
      const role = roleOf(list.map((i) => boxes[i]), whole, soft);
      if (role) names.set(part, role);
    }
  }
  labels.set(def.id, (result = { ids, names }));
  return result;
}

/**
 * Textures are sized in metres on boxes, but a cylinder, ball or turned shape
 * is mapped 0 to 1 however big it is. This works out metres for those too, for
 * finishes whose pattern shows its size.
 */
function metricUV(o: THREE.Mesh) {
  const uv = o.geometry.getAttribute('uv');
  if (!uv) return;
  const { type } = o.geometry;
  const out = uv.clone();
  if (/^(Cylinder|Cone|Sphere|Lathe|Torus|Capsule)/.test(type)) {
    o.geometry.computeBoundingBox();
    const size = o.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(o.scale);
    // Around is the girth; along is the height, or the width of something flat.
    const around = Math.max(size.x, size.z) * Math.PI;
    const along = Math.max(size.y, Math.max(size.x, size.z) / 2);
    const at = o.geometry.getAttribute('position');
    const normal = o.geometry.getAttribute('normal');
    const turned = /^(Cylinder|Cone|Lathe)/.test(type);
    for (let i = 0; i < out.count; i++) {
      // The flat end of a round table or a stool is mapped like a board.
      if (turned && Math.abs(normal.getY(i)) > 0.9) out.setXY(i, at.getX(i) * o.scale.x, at.getZ(i) * o.scale.z);
      else out.setXY(i, uv.getX(i) * around, uv.getY(i) * along);
    }
  } else if (/Box/.test(type)) {
    // The kit maps boxes in metres, the same way on every side; turn it so a
    // picture reads the right way round seen from the front, the right and above.
    const normal = o.geometry.getAttribute('normal');
    for (let i = 0; i < out.count; i++) {
      const [ax, ay, az] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
      if (ay >= ax && ay >= az) out.setY(i, -uv.getY(i));
      else if (ax >= az ? normal.getX(i) > 0 : normal.getZ(i) < 0) out.setX(i, -uv.getX(i));
    }
  }
  o.geometry = o.geometry.clone();
  o.geometry.setAttribute('metric', out);
  o.geometry.setAttribute('fit', fitUV(o.geometry, uv));
}

/**
 * UVs that run 0 to 1 across each face, for a texture laid on once. Boxes
 * are mapped side by side, each side from its own corner; round shapes are
 * mapped 0 to 1 already.
 */
function fitUV(g: THREE.BufferGeometry, uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const out = new THREE.Float32BufferAttribute(new Float32Array(uv.count * 2), 2);
  if (/^(Cylinder|Cone|Sphere|Lathe|Torus|Capsule)/.test(g.type)) {
    for (let i = 0; i < uv.count; i++) out.setXY(i, uv.getX(i), uv.getY(i));
    return out;
  }
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const span = (v: number, lo: number, hi: number) => (hi - lo > 1e-6 ? (v - lo) / (hi - lo) : 0.5);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [span(p.getX(i), min.x, max.x), span(p.getY(i), min.y, max.y), span(p.getZ(i), min.z, max.z)];
    const ax = Math.abs(n?.getX(i) ?? 0);
    const ay = Math.abs(n?.getY(i) ?? 0);
    const az = Math.abs(n?.getZ(i) ?? 1);
    // Seen from outside, so the picture reads the right way round on the front, the right side and the top.
    if (ay >= ax && ay >= az) out.setXY(i, x, 1 - z);
    else if (ax >= az) out.setXY(i, (n.getX(i) > 0 ? 1 - z : z), y);
    else out.setXY(i, n.getZ(i) >= 0 ? x : 1 - x, y);
  }
  return out;
}

/** The model in this colour with `userData.part` on its meshes, which are merged part by part. */
const labelledModel = colouredModels((meshes, def) => {
  const { ids } = partLabels(def);
  meshes.forEach((o, i) => {
    o.userData.part = ids[i];
    if (!(o instanceof THREE.InstancedMesh)) metricUV(o);
  });
});

const remapped = new Map<string, WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>>();
/** The same geometry, sharing its data, with other UVs: `metric` in metres or `fit` 0 to 1 over each face. */
function withUV(g: THREE.BufferGeometry, name: 'metric' | 'fit') {
  const uv = g.getAttribute(name);
  if (!uv) return g;
  let known = remapped.get(name);
  if (!known) remapped.set(name, (known = new WeakMap()));
  let out = known.get(g);
  if (!out) {
    out = new THREE.BufferGeometry();
    for (const n of ['position', 'normal']) if (g.getAttribute(n)) out.setAttribute(n, g.getAttribute(n));
    out.setAttribute('uv', uv);
    out.setIndex(g.index);
    known.set(g, out);
  }
  return out;
}

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'emissiveMap', 'alphaMap'] as const;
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

/** Give one mesh the colour, finish and texture layout chosen for its part. */
function dress(o: THREE.Mesh, part: ItemPart) {
  const material = o.material as THREE.Material;
  const made = madeOf(o)!;
  const finish = KINDS[made.kind].finish ? finishOf(part.finish) : undefined;
  // A picture shows as it is, unless the part is given a colour to tint it.
  const color = part.color ?? (pictureOf(finish?.id) ? '#ffffff' : made.color);
  let next = material;
  if (finish) {
    const made = finish.make(color);
    next = material.side === THREE.DoubleSide ? twoSided(made) : made;
    o.castShadow = !next.transparent;
  } else if (part.color) next = recoloured(material, color);
  const layout = part.layout && isTextured(next) ? part.layout : undefined;
  if (layout?.repeat === 'once') o.geometry = withUV(o.geometry, 'fit');
  else if (finish) o.geometry = withUV(o.geometry, 'metric');
  if (layout) next = laidOut(next, layout);
  o.material = next;
}

/** A copy of the model with some of its parts changed. Parts it does not have are ignored. */
export function dressedModel(def: Model, color: string, parts: Record<string, ItemPart>): THREE.Group {
  const model = labelledModel(def, color);
  for (const o of meshesOf(model)) {
    const part = parts[o.userData.part];
    if (part) dress(o, part);
  }
  return model;
}

/** Only the meshes of one part, all in one material: for showing which part is meant. */
export function partOnly(def: Model, id: string, material: THREE.Material): THREE.Group {
  const model = labelledModel(def, PROBES[0]);
  for (const o of meshesOf(model)) {
    if (o.userData.part !== id) o.visible = false;
    o.material = material;
    o.castShadow = o.receiveShadow = false;
    o.raycast = () => {};
  }
  return model;
}

export interface Part {
  id: string;
  name: string;
  /** Its colour before any change. */
  color: string;
  /** The finish it has before any change; undefined when its surface cannot be changed. */
  finish?: string;
  /** Whether its own surface has a texture that can be laid out. */
  textured: boolean;
}

/** Whether a part shows a texture with this look, so its layout can be changed. */
export function showsTexture(part: Part, look?: ItemPart) {
  const finish = finishOf(look?.finish);
  return finish ? isTextured(finish.make(part.color)) : part.textured;
}

const sizes = new WeakMap<THREE.BufferGeometry, number>();
/** How much of the piece a mesh is, remembered for all its colours. */
function sizeOf(o: THREE.Mesh) {
  let size = sizes.get(o.geometry);
  if (size === undefined) sizes.set(o.geometry, (size = area(boxOf(o).getSize(new THREE.Vector3()))));
  return size;
}

/** The parts of a piece in this colour: its own colour first, then the largest. */
export function partsOf(def: Model, color: string): Part[] {
  const model = labelledModel(def, color);
  model.updateMatrixWorld(true);
  const found = new Map<string, { made: Made; size: number; textured: boolean }>();
  for (const o of meshesOf(model)) {
    const id: string | undefined = o.userData.part;
    const made = madeOf(o);
    if (!id || !made) continue;
    const entry = found.get(id) ?? { made, size: 0, textured: isTextured(o.material as THREE.Material) };
    entry.size += sizeOf(o);
    found.set(id, entry);
  }
  const main = (id: string) => (id.includes('-main') ? 1 : 0);
  const roles = partLabels(def).names;
  const names = new Map<string, number>();
  return [...found]
    .sort(([a, x], [b, y]) => main(b) - main(a) || y.size - x.size)
    .map(([id, { made, textured }]) => {
      const { finish } = KINDS[made.kind];
      const name = roles.get(id) ?? KINDS[made.kind].name;
      const n = (names.get(name) ?? 0) + 1;
      names.set(name, n);
      return { id, name: n > 1 ? `${name} ${n}` : name, color: made.color, finish, textured };
    });
}
