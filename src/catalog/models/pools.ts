/** Swimming pools, hot tubs and poolside things. */
import * as THREE from 'three';
import { COPING } from '../../model/pools';
import { fabric, glow, Kit, matte, metal, wood } from '../kit';
import type { Builder } from '../models';

const STONE = () => matte('#d9d3c6', 0.9);
const CHROME = () => metal('#d4d7da', 0.18);
/** Water surface below the top of the coping. */
const WATER = 0.15;

let tileMap: THREE.Texture | undefined;
/** Small square tiles, 4 to the metre, in white so the material colour tints them. */
function tiles() {
  if (tileMap) return tileMap;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d8dee0';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const shade = 236 + ((i * 7 + j * 3) % 5) * 4;
    g.fillStyle = `rgb(${shade},${shade},${shade})`;
    g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
  }
  tileMap = new THREE.CanvasTexture(c);
  tileMap.wrapS = tileMap.wrapT = THREE.RepeatWrapping;
  tileMap.colorSpace = THREE.SRGBColorSpace;
  tileMap.anisotropy = 4;
  return tileMap;
}

const tiled = (color: string) => new THREE.MeshStandardMaterial({ color, map: tiles(), roughness: 0.25 });

function water(k: Kit, w: number, d: number, y: number, color: string, glowing = false) {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color('#167aa6'), 0.65),
    transparent: true,
    opacity: 0.68,
    roughness: 0.04,
    metalness: 0.1,
    emissive: glowing ? '#1d6f86' : '#000000',
    emissiveIntensity: glowing ? 0.6 : 0,
    depthWrite: false,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, y, 0), m);
  o.renderOrder = 2;
  k.add(o);
}

/** An in-ground pool: the opening is w × d, surrounded by coping; `depth` below the top. */
const pool = (w: number, d: number, depth: number, entry: 'steps' | 'ladder' | 'bench'): Builder => (color) => {
  const k = new Kit();
  const t = tiled(color);
  const W = w + COPING * 2;
  // Coping, flush with the ground and a little proud of it.
  k.box([W, 0.05, COPING], [0, -0.01, -d / 2 - COPING / 2], STONE(), 0.01).box([W, 0.05, COPING], [0, -0.01, d / 2 + COPING / 2], STONE(), 0.01);
  k.box([COPING, 0.05, d], [-w / 2 - COPING / 2, -0.01, 0], STONE(), 0.01).box([COPING, 0.05, d], [w / 2 + COPING / 2, -0.01, 0], STONE(), 0.01);
  // The shell: thin tiled walls and floor seen from inside.
  const s = 0.04;
  k.box([w + s * 2, depth, s], [0, -depth, -d / 2 - s / 2], t, 0).box([w + s * 2, depth, s], [0, -depth, d / 2 + s / 2], t, 0);
  k.box([s, depth, d], [-w / 2 - s / 2, -depth, 0], t, 0).box([s, depth, d], [w / 2 + s / 2, -depth, 0], t, 0);
  k.box([w, s, d], [0, -depth - s, 0], t, 0);
  // A dark band at the waterline and lane-style stripe on the floor.
  k.box([w, 0.12, 0.005], [0, -WATER - 0.1, -d / 2 + 0.003], matte('#2b4f63', 0.4), 0).box([w, 0.12, 0.005], [0, -WATER - 0.1, d / 2 - 0.003], matte('#2b4f63', 0.4), 0);
  k.box([w - 1.2, 0.004, 0.22], [0, -depth, 0], matte('#2b4f63', 0.4), 0);
  if (entry === 'steps') {
    const n = Math.max(3, Math.round((depth - WATER) / 0.3));
    for (let i = 0; i < n; i++) k.box([0.4 + i * 0.4, (depth / n) * (n - i), Math.min(1.6, d)], [-w / 2 + 0.2 + i * 0.2, -depth, d / 2 - Math.min(1.6, d) / 2], t, 0);
  } else if (entry === 'bench') {
    k.box([w, depth - 0.55, 0.45], [0, -depth, -d / 2 + 0.225], t, 0);
  } else {
    for (const x of [-0.25, 0.25]) {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(w / 2 - 0.8 + x, -depth + 0.25, -d / 2 + 0.08), new THREE.Vector3(w / 2 - 0.8 + x, 0.2, -d / 2 + 0.08), new THREE.Vector3(w / 2 - 0.8 + x, 0.7, -d / 2 - 0.15), new THREE.Vector3(w / 2 - 0.8 + x, 0.4, -d / 2 - 0.3), new THREE.Vector3(w / 2 - 0.8 + x, 0.04, -d / 2 - 0.3)]);
      const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.022, 8), CHROME());
      o.castShadow = true;
      k.add(o);
    }
    for (let i = 0; i < 3; i++) k.box([0.5, 0.02, 0.08], [w / 2 - 0.8, -0.35 - i * 0.3, -d / 2 + 0.08], CHROME(), 0.005);
  }
  // Underwater lights.
  for (const x of [-w / 4, w / 4]) k.cyl(0.08, 0.08, 0.01, [x, -0.55, -d / 2 + 0.005], glow('#dff6ff', 1.4), 20, [Math.PI / 2, 0, 0]);
  water(k, w, d, -WATER, color);
  return k.group;
};

const hotTub: Builder = (color) => {
  const k = new Kit();
  const clad = color === '#5d5f63' ? matte(color, 0.7) : wood(color, 0.7);
  // Clad sides with board joints, and a rim around the open top.
  const rim = matte('#e8e4dc', 0.35);
  for (const s of [-1, 1]) {
    k.box([2.1, 0.86, 0.15], [0, 0, s * 0.975], clad, 0.03).box([0.15, 0.86, 1.8], [s * 0.975, 0, 0], clad, 0.03);
    k.box([2.12, 0.06, 0.16], [0, 0.86, s * 0.98], rim, 0.02).box([0.16, 0.06, 1.8], [s * 0.98, 0.86, 0], rim, 0.02);
    for (let i = 0; i < 7; i++) k.box([0.004, 0.84, 0.004], [-0.78 + i * 0.26, 0.01, s * 1.051], matte('#000000', 1), 0);
  }
  // The shell inside, sunk into the cabinet, with seats.
  const shell = matte('#e8eef0', 0.2);
  k.box([1.8, 0.02, 1.8], [0, 0.2, 0], shell, 0);
  for (const [x, z, sx, sz] of [[0, -0.72, 1.8, 0.36], [0, 0.72, 1.8, 0.36], [-0.72, 0, 0.36, 1.08], [0.72, 0, 0.36, 1.08]] as const) k.box([sx, 0.3, sz], [x, 0.2, z], shell, 0.03);
  for (const [x, z] of [[-0.4, -0.9], [0.4, -0.9], [-0.9, 0.3], [0.9, -0.3]]) k.cyl(0.03, 0.03, 0.01, [x, 0.6, z], CHROME(), 12, [Math.PI / 2, 0, 0]);
  water(k, 1.8, 1.8, 0.78, '#7fd6e0', true);
  // Steps up to it.
  k.box([0.8, 0.22, 0.35], [0, 0, 1.25], clad, 0.02).box([0.8, 0.44, 0.3], [0, 0, 1.12], clad, 0.02);
  return k.group;
};

const aboveGround: Builder = (color) => {
  const k = new Kit();
  k.cyl(1.8, 1.8, 1.2, [0, 0, 0], matte(color, 0.55), 48);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    k.box([0.08, 1.2, 0.04], [Math.cos(a) * 1.81, 0, Math.sin(a) * 1.81], matte('#e8e4dc', 0.4), 0.01, [0, -a + Math.PI / 2, 0]);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.05, 8, 64).rotateX(Math.PI / 2).translate(0, 1.2, 0), matte('#e8e4dc', 0.4));
  rim.castShadow = true;
  k.add(rim);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.76, 1.1, 48, 1, true).translate(0, 0.65, 0), new THREE.MeshStandardMaterial({ color: '#6fb8d8', roughness: 0.4, side: THREE.BackSide }));
  k.add(inner);
  const disc = new Kit();
  water(disc, 1, 1, 0, color);
  const w = disc.group.children[0] as THREE.Mesh;
  w.geometry.dispose();
  w.geometry = new THREE.CircleGeometry(1.76, 48).rotateX(-Math.PI / 2).translate(0, 1.08, 0);
  k.add(w);
  // A-frame ladder over the side.
  for (const s of [-1, 1]) for (const z of [-0.35, 0.35]) k.rod([s * 0.0 + 1.82 + s * 0.45, 0, z], [1.82, 1.4, z], 0.02, CHROME());
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) k.box([0.12, 0.03, 0.7], [1.82 + s * (0.45 - i * 0.11), i * 0.33, 0], matte('#e8e4dc', 0.4), 0.008);
  return k.group;
};

const paddlingPool: Builder = (color) => {
  const k = new Kit();
  ['#e85a4f', color, '#4fa3d9'].forEach((c, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.075, 12, 48).rotateX(Math.PI / 2).translate(0, 0.075 + i * 0.14, 0), matte(c, 0.25));
    ring.castShadow = true;
    k.add(ring);
  });
  k.cyl(0.85, 0.85, 0.01, [0, 0, 0], matte('#4fa3d9', 0.3), 40);
  const disc = new Kit();
  water(disc, 1, 1, 0, '#9fe0f0');
  const w = disc.group.children[0] as THREE.Mesh;
  w.geometry.dispose();
  w.geometry = new THREE.CircleGeometry(0.82, 40).rotateX(-Math.PI / 2).translate(0, 0.25, 0);
  k.add(w);
  k.ball(0.12, [0.3, 0.3, 0.2], matte('#f2b134', 0.3));
  return k.group;
};

const divingBoard: Builder = (color) => {
  const k = new Kit();
  k.box([0.5, 0.35, 0.6], [0, 0, -0.75], matte('#d9d3c6', 0.8), 0.02);
  k.box([0.5, 0.05, 2.2], [0, 0.37, 0.0], matte(color, 0.4), 0.02, [-0.04, 0, 0]);
  k.box([0.3, 0.12, 0.3], [0, 0.32, -0.1], CHROME(), 0.01);
  return k.group;
};

const swimRing: Builder = (color) => {
  const k = new Kit();
  // Floats at the water line of an in-ground pool, just below the coping.
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.13, 12, 8, Math.PI / 4).rotateX(Math.PI / 2).rotateY((i * Math.PI) / 4).translate(0, -WATER + 0.04, 0), matte(i % 2 ? '#f4f1ea' : color, 0.25));
    seg.castShadow = true;
    k.add(seg);
  }
  return k.group;
};

const parasol: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.25, 0.28, 0.08, [0, 0, 0], matte('#3a3b3e', 0.6), 24);
  k.cyl(0.02, 0.02, 2.3, [0, 0.08, 0], wood('#d4bd98', 0.5), 12);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.45, 8, 1, true).translate(0, 2.2, 0), Object.assign(fabric(color).clone(), { side: THREE.DoubleSide }));
  canopy.castShadow = true;
  k.add(canopy);
  k.ball(0.04, [0, 2.44, 0], wood('#d4bd98', 0.5));
  return k.group;
};

const poolShower: Builder = (color) => {
  const k = new Kit();
  k.box([0.5, 0.04, 0.5], [0, 0, 0], wood('#a87f55', 0.6), 0.008);
  k.box([0.08, 2.2, 0.08], [0, 0.04, -0.2], matte(color, 0.4), 0.02);
  k.rod([0, 2.2, -0.2], [0, 2.25, 0.05], 0.02, matte(color, 0.4));
  k.cyl(0.12, 0.05, 0.05, [0, 2.17, 0.08], CHROME(), 24);
  return k.group;
};

const daybed: Builder = (color) => {
  const k = new Kit();
  const frame = matte('#3a3b3e', 0.6);
  k.box([1.4, 0.3, 2.0], [0, 0, 0], frame, 0.02).box([1.36, 0.15, 1.96], [0, 0.3, 0], fabric(color), 0.05);
  for (const x of [-0.65, 0.65]) for (const z of [-0.95, 0.95]) k.box([0.05, 1.9, 0.05], [x, 0.3, z], frame, 0.01);
  k.box([1.4, 0.04, 2.0], [0, 2.2, 0], frame, 0.01);
  k.box([1.3, 0.4, 0.15], [0, 0.42, -0.9], fabric('#f4f1ea'), 0.06, [-0.25, 0, 0]);
  for (const x of [-0.62, 0.62]) k.box([0.04, 1.85, 0.5], [x, 0.32, -0.7], fabric('#f4f1ea'), 0.01);
  return k.group;
};

export const poolBuilders = {
  pool: pool(8, 4, 1.5, 'steps'), lapPool: pool(12, 2.5, 1.4, 'ladder'), plungePool: pool(3, 2, 1.4, 'bench'), familyPool: pool(6, 3.5, 1.3, 'steps'),
  hotTub, aboveGround, paddlingPool, divingBoard, swimRing, parasol, poolShower, daybed,
};
