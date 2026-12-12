/** Small building blocks for furniture models. All sizes in metres. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { textureSet } from '../materials/materials';

/** What a material is made of and its colour as asked for; see parts.ts. */
export interface Made {
  kind: 'plain' | 'metal' | 'painted' | 'pile' | 'gloss' | 'glass' | 'glow' | 'leaf' | 'fabric' | 'wood' | 'stone' | 'pattern';
  color: string;
}

const cache = new Map<string, THREE.Material>();
function cached<T extends THREE.Material>(key: string, make: () => T, made?: Made): T {
  let m = cache.get(key) as T | undefined;
  if (!m) {
    m = make();
    if (made) m.userData.made = made;
    cache.set(key, m);
  }
  return m;
}

/** Plain, untextured colour: plastic, enamel, ceramic glaze, printed pictures. */
export const matte = (color: string, roughness = 0.75, metalness = 0) =>
  cached(`m${color}${roughness}${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }), { kind: 'plain', color });

/** Metal with a fine brushed grain, which shows in its highlights. */
export const metal = (color = '#b8bcc0', roughness = 0.28) =>
  cached(`b${color}${roughness}`, () => {
    const t = textureSet('brushed');
    return new THREE.MeshStandardMaterial({ color, roughness: Math.min(1, roughness * 1.2), metalness: 1, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.12, 0.12) });
  }, { kind: 'metal', color });

/** Painted wood or metal: the colour with a faint orange peel and uneven sheen. */
export const painted = (color: string, roughness = 0.5, metalness = 0) =>
  cached(`p${color}${roughness}${metalness}`, () => {
    const t = textureSet('paintFinish');
    return new THREE.MeshStandardMaterial({ color, map: t.map, roughness, metalness, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.25, 0.25) });
  }, { kind: 'painted', color });

/** A rug's pile: deeper and softer than upholstery. */
export const pile = (color: string) =>
  cached(`r${color}`, () => {
    const t = textureSet('pile');
    return new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(1.12), map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 1 });
  }, { kind: 'pile', color });
export const ceramic = (color = '#f4f3ef') =>
  cached(`c${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1 }), { kind: 'gloss', color });
export const glass = (color = '#cfe4ea') =>
  cached(`glass${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }), { kind: 'glass', color });
export const mirrorGlass = () => matte('#dfe6e8', 0.03, 1);
export const glow = (color = '#ffd9a0', intensity = 1.6) =>
  cached(`g${color}${intensity}`, () => new THREE.MeshStandardMaterial({ color: '#f5ead8', emissive: color, emissiveIntensity: intensity, roughness: 0.6 }), { kind: 'glow', color });

/** Something lit in its own colour, rather than a lamp's pale shade. */
export const glowing = (color: string) =>
  cached(`gg${color}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.6 }), { kind: 'glow', color });

/** Two-sided, slightly glossy leaf material. */
export const leafMaterial = (color: string) =>
  cached(`leaf${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }), { kind: 'leaf', color });

export const fabric = (color: string) =>
  cached(`f${color}`, () => {
    const t = textureSet('fabric');
    return new THREE.MeshStandardMaterial({ color, map: t.map, normalMap: t.normalMap, roughness: 0.96 });
  }, { kind: 'fabric', color });

export const wood = (color: string, roughness = 0.55) =>
  cached(`w${color}${roughness}`, () => {
    // The grain texture is a pale neutral that the colour tints.
    const t = textureSet('grain');
    // The grain's faint relief catches the light like open pores.
    return new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(1.35), map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.35, 0.35), roughness });
  }, { kind: 'wood', color });

/** A polished stone worktop, marble by default. */
export const stoneTop = (id = 'marbleSlab') =>
  cached(`s${id}`, () => {
    const t = textureSet(id);
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.18 });
  }, { kind: 'stone', color: '#ffffff' });

/** A patterned or textured surface from materials.ts; its neutral tones take the colour. */
export const patterned = (id: string, color: string, roughness: number) =>
  cached(`t${id}${color}`, () => {
    const t = textureSet(id);
    return new THREE.MeshStandardMaterial({ color, map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness });
  }, { kind: 'pattern', color });

/** The same material in another colour, keeping its texture, sheen and strength of tint. */
export const recoloured = (m: THREE.Material, color: string) =>
  cached(`re${m.uuid}${color}`, () => {
    const out = m.clone() as THREE.MeshStandardMaterial;
    const made: Made = m.userData.made;
    if (made.kind === 'glow') out.emissive.set(color);
    out.color.set(color).multiplyScalar(made.kind === 'wood' ? 1.35 : made.kind === 'pile' ? 1.12 : 1);
    out.userData = { made: { ...made, color } };
    return out;
  });

/** The same material seen from both sides, for open shapes. */
export const twoSided = (m: THREE.Material) => cached(`two${m.uuid}`, () => Object.assign(m.clone(), { side: THREE.DoubleSide }));

export type V3 = [number, number, number];

function mesh(g: THREE.BufferGeometry, m: THREE.Material, at: V3, rot?: V3) {
  const o = new THREE.Mesh(g, m);
  o.position.set(...at);
  if (rot) o.rotation.set(...rot);
  o.castShadow = !m.transparent;
  o.receiveShadow = true;
  return o;
}

/** Scale box UVs to metres so textures keep their real size. */
function metricUVs(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i), p.getZ(i));
    else if (ax >= az) uv.setXY(i, p.getZ(i), p.getY(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  return g;
}

/** Makes one furniture model in the given colour. */
export type Builder = (color: string) => THREE.Group;

export class Kit {
  group = new THREE.Group();
  add(...objects: THREE.Object3D[]) {
    this.group.add(...objects);
    return this;
  }
  /** Box with softened edges; `at` is the centre of its bottom face. */
  box(size: V3, at: V3, m: THREE.Material, radius = 0.008, rot?: V3) {
    const r = Math.min(radius, Math.min(...size) / 2 - 0.0005);
    const g = r > 0.001 ? new RoundedBoxGeometry(size[0], size[1], size[2], radius > 0.03 ? 4 : 2, r) : new THREE.BoxGeometry(...size);
    return this.add(mesh(metricUVs(g), m, [at[0], at[1] + size[1] / 2, at[2]], rot));
  }
  cyl(rTop: number, rBottom: number, h: number, at: V3, m: THREE.Material, segments = 28, rot?: V3) {
    return this.add(mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), m, [at[0], at[1] + h / 2, at[2]], rot));
  }
  /** Tube between two points. */
  rod(a: V3, b: V3, r: number, m: THREE.Material) {
    const from = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(from);
    const o = mesh(new THREE.CylinderGeometry(r, r, dir.length(), 12), m, [0, 0, 0]);
    o.position.copy(from).addScaledVector(dir, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return this.add(o);
  }
  ball(r: number, at: V3, m: THREE.Material, scale: V3 = [1, 1, 1]) {
    const o = mesh(new THREE.SphereGeometry(r, 24, 16), m, at);
    o.scale.set(...scale);
    return this.add(o);
  }
  /** Surface of revolution from [radius, height] pairs. */
  lathe(profile: [number, number][], at: V3, m: THREE.Material, scale: V3 = [1, 1, 1]) {
    const material = twoSided(m);
    const o = mesh(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), 40), material, at);
    o.scale.set(...scale);
    return this.add(o);
  }
  /** A ready-made geometry placed with Y-X-Z Euler angles; the geometry is shared, not copied. */
  part(g: THREE.BufferGeometry, m: THREE.Material, at: V3, rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) {
    const o = new THREE.Mesh(g, m);
    o.position.set(...at);
    o.rotation.order = 'YXZ';
    o.rotation.set(...rot);
    o.scale.set(...scale);
    o.castShadow = o.receiveShadow = true;
    return this.add(o);
  }
  legs(w: number, d: number, h: number, r: number, m: THREE.Material, inset = 0.05, y = 0) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.cyl(r, r * 0.65, h, [sx * (w / 2 - inset), y, sz * (d / 2 - inset)], m, 14);
    return this;
  }
  /** A cloud of leaf cards, deterministic for a given seed. */
  foliage(centre: V3, radius: V3, count: number, leaf: number, colors: string[], seed = 1) {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const shape = new THREE.CircleGeometry(leaf, 6);
    shape.scale(1, 0.6, 1);
    const dummy = new THREE.Object3D();
    colors.forEach((color, ci) => {
      const n = Math.ceil(count / colors.length);
      const m = leafMaterial(color);
      const inst = new THREE.InstancedMesh(shape, m, n);
      for (let i = 0; i < n; i++) {
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(2 * rnd() - 1);
        const k = 0.55 + 0.45 * Math.sqrt(rnd());
        dummy.position.set(
          centre[0] + Math.sin(phi) * Math.cos(theta) * radius[0] * k,
          centre[1] + Math.cos(phi) * radius[1] * k + ci * 0.002,
          centre[2] + Math.sin(phi) * Math.sin(theta) * radius[2] * k,
        );
        dummy.rotation.set(rnd() * 3, rnd() * 6, rnd() * 3);
        dummy.scale.setScalar(0.7 + rnd() * 0.6);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.castShadow = inst.receiveShadow = true;
      this.group.add(inst);
    });
    return this;
  }
}
