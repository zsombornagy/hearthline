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
import type { ItemPart } from '../model/types';
import { ceramic, fabric, glass, glowing, matte, metal, painted, patterned, pile, recoloured, twoSided, wood, type Made } from './kit';
import { mergeModel } from './merge';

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

const meshesOf = (root: THREE.Object3D) => {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => void (o instanceof THREE.Mesh && list.push(o)));
  return list;
};
const madeOf = (o: THREE.Mesh): Made | undefined => (Array.isArray(o.material) ? undefined : o.material.userData.made);

type Model = { id: string; build: (color: string) => THREE.Group };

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
  }
  o.geometry = o.geometry.clone();
  o.geometry.setAttribute('metric', out);
}

const labelled = new Map<string, THREE.Group>();
/** The model in this colour with `userData.part` on its meshes, which are merged part by part. */
function labelledModel(def: Model, color: string) {
  const key = `${def.id}:${color}`;
  let model = labelled.get(key);
  if (!model) {
    const { ids } = partLabels(def);
    model = def.build(color);
    meshesOf(model).forEach((o, i) => {
      o.userData.part = ids[i];
      if (!(o instanceof THREE.InstancedMesh)) metricUV(o);
    });
    labelled.set(key, mergeModel(model));
  }
  return model;
}

const metric = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** The same geometry, sharing its data, mapped in metres. */
function inMetres(g: THREE.BufferGeometry) {
  const uv = g.getAttribute('metric');
  if (!uv) return g;
  let out = metric.get(g);
  if (!out) {
    out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) if (g.getAttribute(name)) out.setAttribute(name, g.getAttribute(name));
    out.setAttribute('uv', uv);
    out.setIndex(g.index);
    metric.set(g, out);
  }
  return out;
}

/** Give one mesh the colour and finish chosen for its part. */
function dress(o: THREE.Mesh, part: ItemPart) {
  const material = o.material as THREE.Material;
  const made = madeOf(o)!;
  const color = part.color ?? made.color;
  const finish = KINDS[made.kind].finish ? finishes.get(part.finish ?? '') : undefined;
  if (!finish) {
    if (part.color) o.material = recoloured(material, color);
    return;
  }
  const next = finish.make(color);
  o.material = material.side === THREE.DoubleSide ? twoSided(next) : next;
  o.castShadow = !next.transparent;
  o.geometry = inMetres(o.geometry);
}

/** A copy of the model with some of its parts changed. Parts it does not have are ignored. */
export function dressedModel(def: Model, color: string, parts: Record<string, ItemPart>): THREE.Group {
  const model = labelledModel(def, color).clone(true);
  for (const o of meshesOf(model)) {
    const part = parts[o.userData.part];
    if (part) dress(o, part);
  }
  return model;
}

/** Only the meshes of one part, all in one material: for showing which part is meant. */
export function partOnly(def: Model, color: string, id: string, material: THREE.Material): THREE.Group {
  const model = labelledModel(def, color).clone(true);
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
}

const lists = new Map<string, Part[]>();
/** The parts of a piece in this colour: its own colour first, then the largest. */
export function partsOf(def: Model, color: string): Part[] {
  const key = `${def.id}:${color}`;
  let list = lists.get(key);
  if (!list) {
    const model = labelledModel(def, color);
    model.updateMatrixWorld(true);
    const found = new Map<string, { made: Made; size: number }>();
    for (const o of meshesOf(model)) {
      const id: string | undefined = o.userData.part;
      const made = madeOf(o);
      if (!id || !made) continue;
      const entry = found.get(id) ?? { made, size: 0 };
      entry.size += area(boxOf(o).getSize(new THREE.Vector3()));
      found.set(id, entry);
    }
    const main = (id: string) => (id.includes('-main') ? 1 : 0);
    const roles = partLabels(def).names;
    const names = new Map<string, number>();
    list = [...found]
      .sort(([a, x], [b, y]) => main(b) - main(a) || y.size - x.size)
      .map(([id, { made }]) => {
        const { finish } = KINDS[made.kind];
        const name = roles.get(id) ?? KINDS[made.kind].name;
        const n = (names.get(name) ?? 0) + 1;
        names.set(name, n);
        return { id, name: n > 1 ? `${name} ${n}` : name, color: made.color, finish };
      });
    lists.set(key, list);
  }
  return list;
}
