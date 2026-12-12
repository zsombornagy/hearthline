/**
 * What stands on the land beyond the plot: trees, reeds, wheat, rocks and
 * water, as chosen by the surroundings. Each kind is one instanced mesh of a
 * few dozen triangles, so a whole forest costs a handful of draw calls.
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { textureSet } from '../materials/materials';
import { grow, type Growth, type Place, type SceneryKind } from '../model/places';
import { drawnHeight, edgeKey } from '../model/surround';
import type { Terrain } from '../model/types';
import { useStore } from '../store/store';
import { wake } from './render';

type P = [number, number, number];

/** A shape in one colour, darker towards its foot when `foot` is below 1. */
function tinted(g: THREE.BufferGeometry, color: string, at: P = [0, 0, 0], rot: P = [0, 0, 0], scale: P = [1, 1, 1], foot = 1) {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  flat.deleteAttribute('uv');
  flat.computeBoundingBox();
  const { min, max } = flat.boundingBox!;
  const c = new THREE.Color(color);
  const p = flat.getAttribute('position');
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = foot + (1 - foot) * ((p.getY(i) - min.y) / (max.y - min.y || 1));
    colors.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** Repeatable numbers between 0 and 1. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

/** A round shape with an uneven surface: a crown of leaves or a boulder. */
function lump(r: number, detail: number, rough: number, seed: number) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // By position, so triangles that share a corner stay joined.
    const n = Math.sin(p.getX(i) * 7.3 + seed) * Math.sin(p.getY(i) * 6.1 + seed * 2) * Math.sin(p.getZ(i) * 8.7 + seed * 3);
    const k = 1 + n * rough;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A crown of leaves: a lump shaded as if it were round, so it looks soft rather than cut. */
function crown(r: number, seed: number) {
  const g = lump(r, 1, 0.35, seed);
  const p = g.getAttribute('position');
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) g.getAttribute('normal').setXYZ(i, ...(n.fromBufferAttribute(p, i).normalize().toArray() as P));
  return g;
}

/** Thin upright blades in a clump, lit as the ground is so they blend with it. */
function blades(count: number, spread: number, height: number, width: number, color: string, seed: number, tip?: { color: string; length: number; width: number }) {
  const rnd = random(seed);
  const out: THREE.BufferGeometry[] = [];
  const blade = (x: number, z: number, h0: number, h1: number, w: number, turn: number, lean: number, c: string, foot: number) => {
    const g = new THREE.BufferGeometry();
    const dx = Math.cos(turn) * w;
    const dz = Math.sin(turn) * w;
    const lx = Math.sin(turn) * lean;
    const lz = -Math.cos(turn) * lean;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x - dx + lx * h0, h0, z - dz + lz * h0, x + dx + lx * h0, h0, z + dz + lz * h0, x + lx * h1, h1, z + lz * h1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    out.push(tinted(g, c, undefined, undefined, undefined, foot));
  };
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * spread;
    const [x, z, h, turn, lean] = [Math.cos(a) * r, Math.sin(a) * r, height * (0.7 + rnd() * 0.5), rnd() * Math.PI, (rnd() - 0.5) * 0.5];
    blade(x, z, 0, h, width, turn, lean, color, 0.5);
    if (tip) blade(x, z, h - tip.length, h + tip.length * 0.5, tip.width, turn, lean, tip.color, 1);
  }
  return out;
}

const trunk = (h: number, r: number, color: string, top = 0.6) => tinted(new THREE.CylinderGeometry(r * top, r, h, 6, 1, true), color, [0, h / 2, 0]);

function conifer(green: string, snow?: string) {
  const out = [trunk(1.6, 0.16, '#4a3726')];
  for (let i = 0; i < 4; i++) {
    const r = 1.65 - i * 0.37;
    const y = 2 + i * 1.35;
    out.push(tinted(new THREE.ConeGeometry(r, 2.5, 8, 1, true), green, [0, y, 0], [0, i, 0], undefined, 0.55));
    if (snow) out.push(tinted(new THREE.ConeGeometry(r * 0.74, 1.8, 8, 1, true), snow, [0, y + 0.42, 0], [0, i, 0], undefined, 0.9));
  }
  return out;
}

const PETALS = ['#f2d13c', '#f6f3ee', '#d9547f', '#8a78d0', '#e2573a'];

const MODELS: Record<SceneryKind, () => THREE.BufferGeometry[]> = {
  conifer: () => conifer('#2c4a26'),
  snowConifer: () => conifer('#2b4433', '#dfe7ef'),
  tree: () => [
    trunk(2.6, 0.2, '#54402d'),
    tinted(crown(1.7, 1), '#466a24', [0, 3.9, 0], [0, 0, 0], [1, 0.9, 1], 0.5),
    tinted(crown(1.15, 4), '#547a2b', [0.95, 3.2, 0.5], [0, 1, 0], [1, 0.85, 1], 0.5),
    tinted(crown(1.05, 7), '#4d7227', [-0.85, 3.3, -0.6], [0, 2, 0], [1, 0.85, 1], 0.5),
  ],
  palm: () => {
    const out: THREE.BufferGeometry[] = [];
    let at = new THREE.Vector3();
    for (let i = 0; i < 4; i++) {
      const next = at.clone().add(new THREE.Vector3(0.12 + i * 0.1, 1.25, 0));
      const dir = next.clone().sub(at);
      const g = new THREE.CylinderGeometry(0.13 - i * 0.012, 0.15 - i * 0.012, dir.length(), 6, 1, true);
      out.push(tinted(g, '#7a6145', at.clone().add(next).multiplyScalar(0.5).toArray() as P, [0, 0, -Math.atan2(dir.x, dir.y)]));
      at = next;
    }
    for (let i = 0; i < 11; i++) {
      // A frond: a strip that rises, then droops.
      const g = new THREE.PlaneGeometry(0.62, 2.6, 2, 5).translate(0, 1.3, 0).rotateX(Math.PI / 2);
      const p = g.getAttribute('position');
      for (let k = 0; k < p.count; k++) {
        const t = p.getZ(k) / 2.6;
        p.setX(k, p.getX(k) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)));
        p.setY(k, 0.75 * t - 1.9 * t * t - Math.abs(p.getX(k)) * 0.5);
      }
      g.computeVertexNormals();
      out.push(tinted(g, i % 2 ? '#4f7530' : '#5f8236', at.toArray() as P, [0, (i / 11) * Math.PI * 2 + (i % 2) * 0.2, 0], [1, 1, 0.85 + (i % 3) * 0.12]));
    }
    return out;
  },
  deadTree: () => {
    const bark = '#5d544a';
    const limb = (y: number, turn: number, lean: number, l: number, r: number) => {
      const g = new THREE.ConeGeometry(r, l, 5, 1, true).translate(0, l / 2, 0).rotateZ(lean).rotateY(turn);
      return tinted(g, bark, [0, y, 0]);
    };
    return [limb(0, 0, 0.08, 5, 0.2), limb(1.8, 0.6, 0.9, 2, 0.09), limb(2.4, 2.7, 0.8, 1.9, 0.08), limb(3, 4.4, 0.75, 1.5, 0.07), limb(3.6, 1.7, 0.6, 1.1, 0.05)];
  },
  bush: () => [
    tinted(crown(0.8, 2), '#4a6a2a', [0, 0.45, 0], undefined, [1, 0.75, 1], 0.5),
    tinted(crown(0.55, 5), '#587a31', [0.6, 0.35, 0.2], undefined, [1, 0.75, 1], 0.5),
  ],
  cactus: () => {
    const green = '#4f7045';
    const stem = (r: number, h: number, at: P, rot?: P) => tinted(new THREE.CapsuleGeometry(r, h, 2, 8), green, at, rot, undefined, 0.75);
    return [
      stem(0.22, 2.4, [0, 1.35, 0]),
      stem(0.13, 0.4, [0.36, 1.25, 0], [0, 0, Math.PI / 2]), stem(0.13, 0.85, [0.6, 1.7, 0]),
      stem(0.12, 0.35, [-0.34, 1.65, 0], [0, 0, Math.PI / 2]), stem(0.12, 0.6, [-0.54, 2, 0]),
    ];
  },
  rock: () => [tinted(lump(0.6, 1, 0.5, 3), '#817c74', [0, 0.18, 0], undefined, [1.2, 0.75, 0.95], 0.65)],
  reeds: () => blades(9, 0.4, 1.5, 0.028, '#6f7a3a', 11, { color: '#5b3d24', length: 0.16, width: 0.05 }),
  wheat: () => blades(15, 0.75, 0.95, 0.026, '#b6943f', 5, { color: '#dcb04a', length: 0.2, width: 0.06 }),
  grass: () => blades(11, 0.32, 0.42, 0.024, '#6d8a36', 3),
  flowers: () => [
    ...blades(6, 0.35, 0.3, 0.02, '#64843a', 8),
    ...[[0.1, 0.36, 0.05], [-0.32, 0.3, 0.16], [0.3, 0.27, -0.32], [-0.1, 0.4, -0.3], [0.42, 0.33, 0.2], [-0.4, 0.34, -0.12], [0.05, 0.3, 0.4]].map((at, i) =>
      tinted(new THREE.CircleGeometry(0.06, 5).rotateX(-1.1), PETALS[i % PETALS.length], at as P)),
  ],
};
const geometries = new Map<SceneryKind, THREE.BufferGeometry>();
function geometryOf(kind: SceneryKind) {
  let g = geometries.get(kind);
  if (!g) geometries.set(kind, (g = mergeGeometries(MODELS[kind]())!));
  return g;
}

/**
 * Things between the camera and the plot shrink away, so a forest opens up
 * on the side it is looked at from. Off in walk mode, where you are in it,
 * and in the plan, where nothing is in the way.
 */
const opening = { openView: { value: 1 } };
/** Blades are lit from above on both sides; everything else is shaded as it is turned. */
const BLADES = new Set<SceneryKind>(['reeds', 'wheat', 'grass', 'flowers']);
const materials = new Map<boolean, THREE.MeshStandardMaterial>();
function sceneryMaterial(kind: SceneryKind) {
  const thin = BLADES.has(kind);
  const made = materials.get(thin);
  if (made) return made;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, opening);
    shader.vertexShader = `uniform float openView;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
       vec2 from = cameraPosition.xz;
       float reach = max(length(from), 0.001);
       vec2 here = instanceMatrix[3].xz;
       float along = dot(here, from) / reach;
       float across = abs(here.x * from.y - here.y * from.x) / reach;
       float inWay = step(0.0, along) * (1.0 - smoothstep(reach + 4.0, reach + 14.0, along)) * (1.0 - smoothstep(30.0, 42.0, across));
       transformed *= 1.0 - inWay * openView;
       #endif`,
    );
    if (thin) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
  };
  material.customProgramCacheKey = () => `scenery${thin}`;
  materials.set(thin, material);
  return material;
}

/** Enough to build the mesh once and only move things when the land changes. */
function Grove({ place, growth, terrain, edge, base }: { place: Place; growth: Growth; terrain: Terrain; edge: string; base: number }) {
  const high = useStore((s) => s.quality === 'high');
  const plants = useMemo(() => grow(place, growth, terrain.size / 2), [place, growth, terrain.size]);
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometryOf(growth.kind), sceneryMaterial(growth.kind), plants.length);
    const c = new THREE.Color();
    plants.forEach((p, i) => m.setColorAt(i, c.setScalar(p.shade)));
    m.raycast = () => {};
    m.receiveShadow = false;
    return m;
  }, [plants, growth.kind]);
  useMemo(() => {
    const o = new THREE.Object3D();
    plants.forEach((p, i) => {
      o.position.set(p.x, drawnHeight(terrain, p, base, place.id) - 0.03, p.y);
      o.rotation.y = p.turn;
      o.scale.setScalar(p.size);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    // Only the plot's edge matters out here, so shaping the garden leaves the plants alone.
  }, [mesh, plants, edge, base, place.id]);
  useEffect(() => () => void mesh.dispose(), [mesh]);
  // The faster look keeps half: the order is random, so it thins evenly.
  mesh.count = high ? plants.length : Math.ceil(plants.length / 2);
  return <primitive object={mesh} userData={{ noPick: true }} />;
}

/** Still water with a hint of ripples, with a hole where the plot is. */
function Water({ water, half, base }: { water: NonNullable<Place['water']>; half: number; base: number }) {
  const [geometry, surface] = useMemo(() => {
    const [x0, y0, x1, y1] = water.area;
    const shape = new THREE.Shape([[x0, -y0], [x1, -y0], [x1, -y1], [x0, -y1]].map(([x, y]) => new THREE.Vector2(x, y)));
    const h = half + 2;
    if (x0 < -h && x1 > h && y0 < -h && y1 > h) shape.holes.push(new THREE.Path([[-h, -h], [-h, h], [h, h], [h, -h]].map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    const ripples = textureSet('paintFinish').normalMap!.clone();
    ripples.repeat.set(1 / 5, 1 / 7);
    ripples.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ color: water.color, roughness: 0.38, metalness: 0.1, envMapIntensity: 0.6, transparent: !water.open, opacity: water.open ? 1 : 0.86, normalMap: ripples, normalScale: new THREE.Vector2(0.35, 0.35) });
    return [g, m] as const;
  }, [water, half]);
  useEffect(() => () => {
    geometry.dispose();
    surface.normalMap?.dispose();
    surface.dispose();
  }, [geometry, surface]);
  return <mesh geometry={geometry} material={surface} position-y={base + water.level} userData={{ noPick: true }} raycast={() => {}} />;
}

export function Scenery({ place, terrain, base }: { place: Place; terrain: Terrain; base: number }) {
  const orbiting = useStore((s) => s.view === 'orbit');
  const edge = useMemo(() => edgeKey(terrain), [terrain]);
  opening.openView.value = orbiting ? 1 : 0;
  useEffect(() => wake(), [place, orbiting]);
  return (
    <>
      {place.water && <Water water={place.water} half={terrain.size / 2} base={base} />}
      {place.growth.map((g) => <Grove key={`${place.id}${g.kind}`} place={place} growth={g} terrain={terrain} edge={edge} base={base} />)}
    </>
  );
}
