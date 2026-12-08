/** House plants and garden planting, built from real leaf shapes. */
import * as THREE from 'three';
import { ceramic, Kit, leafMaterial, matte, wood, type V3 } from '../kit';
import type { Builder } from '../models';

const SOIL = '#3d2c1f';
const BARK = '#5a4535';

/** Deterministic random numbers so a model looks the same every time. */
function random(seed: number) {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

/**
 * A flat leaf in the XY plane, base at the origin, tip at (0, 1), bent back
 * towards +z by `droop`. `shape` gives the half-width at height t (0..1).
 */
function leafGeometry(shape: (t: number) => number, droop = 0.25, slits = 0, steps = 24) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) pts.push(new THREE.Vector2(shape(i / steps), i / steps));
  for (let i = steps; i >= 0; i--) pts.push(new THREE.Vector2(-shape(i / steps), i / steps));
  const outline = new THREE.Shape(pts);
  // Monstera-style splits: thin holes running out from the midrib.
  for (let i = 0; i < slits; i++) {
    const t = 0.22 + (i * 0.6) / slits;
    for (const side of [-1, 1]) {
      const w = shape(t);
      const hole = new THREE.Path();
      const x0 = side * w * 0.2;
      const x1 = side * w * 0.93;
      hole.moveTo(x0, t);
      hole.lineTo(x1, t + 0.04);
      hole.lineTo(x1, t + 0.1);
      hole.lineTo(x0, t + 0.018);
      hole.closePath();
      outline.holes.push(hole);
    }
  }
  const g = new THREE.ShapeGeometry(outline, 6);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, droop * p.getY(i) * p.getY(i) + 0.04 * p.getX(i) * p.getX(i));
  g.computeVertexNormals();
  return g;
}

const cache = new Map<string, THREE.BufferGeometry>();
const shared = (key: string, make: () => THREE.BufferGeometry) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!);

const MONSTERA = () => shared('monstera', () => leafGeometry((t) => 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.6 * (1 - 0.3 * t), 0.18, 5));
const OVAL = () => shared('oval', () => leafGeometry((t) => 0.32 * Math.sin(Math.PI * t) ** 0.8, 0.12));
const FIDDLE = () => shared('fiddle', () => leafGeometry((t) => 0.36 * Math.sin(Math.PI * t) ** 0.6 * (0.6 + 0.6 * t) * (1 - 0.15 * t), 0.08));
const SWORD = () => shared('sword', () => leafGeometry((t) => 0.09 * (1 - t ** 3) * Math.min(1, t * 6 + 0.4), 0.02, 0, 12));
const PADDLE = () => shared('paddle', () => leafGeometry((t) => 0.2 * Math.sin(Math.PI * t) ** 0.7, 0.1));
const LEAFLET = () => shared('leaflet', () => leafGeometry((t) => 0.08 * Math.sin(Math.PI * t), 0.1, 0, 8));
const PETAL = () => shared('petal', () => leafGeometry((t) => 0.45 * Math.sin(Math.PI * t) ** 0.6, -0.15, 0, 8));

/** A tapered pot with soil; returns the height of the soil. */
function pot(k: Kit, color: string, r: number, h: number, style: 'tapered' | 'cylinder' | 'bowl' | 'basket' = 'tapered') {
  const c = style === 'basket' ? matte(color, 0.95) : ceramic(color);
  if (style === 'cylinder') k.lathe([[0.001, 0], [r, 0], [r, h], [r - 0.012, h], [r - 0.012, h * 0.9]], [0, 0, 0], c);
  else if (style === 'bowl') k.lathe([[0.001, 0], [r * 0.55, 0], [r, h * 0.7], [r * 0.98, h], [r * 0.9, h * 0.95]], [0, 0, 0], c);
  else k.lathe([[0.001, 0], [r * 0.72, 0], [r, h], [r - 0.015, h], [r - 0.02, h * 0.9]], [0, 0, 0], c);
  if (style === 'basket') for (let i = 1; i < 6; i++) k.cyl(r * (0.72 + 0.28 * (i / 6)) + 0.003, r * (0.72 + 0.28 * ((i - 1) / 6)) + 0.003, 0.008, [0, (h * i) / 6 - 0.004, 0], matte('#8a6a48', 0.95), 28);
  k.cyl(r - 0.02, r - 0.02, 0.01, [0, h * 0.9 - 0.01, 0], matte(SOIL, 1), 24);
  return h * 0.9;
}

/** A leaf on a stem from `from`, pointing along yaw/tilt. */
function leafOn(k: Kit, g: THREE.BufferGeometry, color: string, from: V3, yaw: number, tilt: number, size: number, stem = 0, stemColor = '#4a6b2e') {
  let base = from;
  if (stem > 0) {
    const out: V3 = [from[0] + Math.sin(yaw) * Math.sin(tilt) * stem, from[1] + Math.cos(tilt) * stem, from[2] + Math.cos(yaw) * Math.sin(tilt) * stem];
    k.rod(from, out, 0.006 + size * 0.008, matte(stemColor, 0.8));
    base = out;
  }
  k.part(g, leafMaterial(color), base, [tilt, yaw, 0], [size, size, size]);
}

const monstera: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.22, 0.36);
  const r = random(3);
  for (let i = 0; i < 11; i++) {
    const yaw = i * 2.4 + r() * 0.4;
    const tilt = 0.35 + r() * 0.75;
    leafOn(k, MONSTERA(), i % 3 ? '#2f5a2c' : '#3d6b35', [0, top, 0], yaw, tilt, 0.38 + r() * 0.16, 0.35 + r() * 0.45);
  }
  return k.group;
};

const fiddleFig: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.2, 0.34, 'cylinder');
  k.rod([0, top, 0], [0.03, 1.2, 0.02], 0.025, matte(BARK, 0.9));
  const r = random(5);
  for (let i = 0; i < 22; i++) {
    const y = 0.75 + (i / 22) * 1.1;
    const yaw = i * 2.1;
    const off: V3 = [0.03 + Math.sin(yaw) * 0.05, Math.min(y, 1.7), Math.cos(yaw) * 0.05];
    leafOn(k, FIDDLE(), i % 2 ? '#2b4f25' : '#3a6630', off, yaw, 0.6 + r() * 0.5, 0.26 + r() * 0.08, 0.06);
  }
  return k.group;
};

const snakePlant: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.15, 0.28, 'cylinder');
  const r = random(7);
  for (let i = 0; i < 14; i++) {
    const yaw = r() * Math.PI * 2;
    const x = Math.sin(yaw) * 0.06 * r();
    const z = Math.cos(yaw) * 0.06 * r();
    leafOn(k, SWORD(), i % 3 === 0 ? '#7a8f3a' : i % 2 ? '#2f4d2a' : '#46663a', [x, top, z], yaw, r() * 0.25, 0.55 + r() * 0.35);
  }
  return k.group;
};

/** A palm frond: a curved rib carrying pairs of leaflets. */
function frond(k: Kit, from: V3, yaw: number, rise: number, length: number, color: string, leaflet: number) {
  const steps = 10;
  let prev = from;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const out = length * t;
    const p: V3 = [from[0] + Math.sin(yaw) * out, from[1] + rise * t - length * 0.55 * t * t, from[2] + Math.cos(yaw) * out];
    k.rod(prev, p, 0.005, matte('#5a7a35', 0.8));
    if (t > 0.15) for (const side of [-1, 1]) k.part(LEAFLET(), leafMaterial(color), p, [1.2 + t * 0.4, yaw + side * 1.1, 0], [leaflet * (1.2 - t * 0.6), leaflet * (1.2 - t * 0.6), leaflet]);
    prev = p;
  }
}

const palm: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.22, 0.38, 'basket');
  const r = random(11);
  for (let i = 0; i < 4; i++) k.rod([0, top, 0], [Math.sin(i * 1.6) * 0.05, 1.0 + i * 0.12, Math.cos(i * 1.6) * 0.05], 0.012, matte('#6b7a3a', 0.8));
  for (let i = 0; i < 9; i++) frond(k, [Math.sin(i) * 0.04, 1.0 + (i % 4) * 0.12, Math.cos(i) * 0.04], i * 2.39 + r() * 0.3, 0.35 + r() * 0.3, 0.75 + r() * 0.3, i % 2 ? '#3b6b2e' : '#4f8038', 0.34);
  return k.group;
};

const fern: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.05, 0.05, 0.75, [0, 0, 0], wood('#4a3526', 0.6), 16);
  k.cyl(0.18, 0.12, 0.02, [0, 0.75, 0], wood('#4a3526', 0.6), 24);
  const p = new Kit();
  const top = 0.77 + pot(p, color, 0.2, 0.25);
  p.group.position.y = 0.77;
  k.add(p.group);
  for (let i = 0; i < 16; i++) frond(k, [0, top, 0], i * 2.39, 0.2, 0.55, i % 2 ? '#4f8a35' : '#5f9a40', 0.18);
  return k.group;
};

const cactus: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.16, 0.26);
  const g = matte('#4f7a45', 0.7);
  k.cyl(0.075, 0.08, 0.85, [0, top, 0], g, 12).ball(0.075, [0, top + 0.85, 0], g);
  for (const [s, y, h] of [[1, 0.35, 0.3], [-1, 0.5, 0.22]] as const) {
    k.rod([0, top + y, 0], [s * 0.16, top + y, 0], 0.045, g);
    k.cyl(0.045, 0.045, h, [s * 0.16, top + y, 0], g, 10).ball(0.045, [s * 0.16, top + y + h, 0], g);
  }
  return k.group;
};

const succulents: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.14, 0.09, 'bowl');
  const r = random(13);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    const c: V3 = [Math.sin(a) * 0.07 * (i > 0 ? 1 : 0), top, Math.cos(a) * 0.07 * (i > 0 ? 1 : 0)];
    const tone = ['#8fae7a', '#6f9a6a', '#b4a7c4', '#9ab88a'][i % 4];
    for (let j = 0; j < 10; j++) k.part(PETAL(), leafMaterial(tone), c, [0.5 + (j / 10) * 0.9, j * 2.4 + r(), 0], [0.05, 0.05, 0.05]);
  }
  return k.group;
};

const hanging: Builder = (color) => {
  const k = new Kit();
  // Origin at the bottom of the pot; the cords rise to the ceiling.
  const h = 0.9;
  pot(k, color, 0.13, 0.16, 'bowl');
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.rod([Math.cos(a) * 0.13, 0.15, Math.sin(a) * 0.13], [0, h, 0], 0.003, matte('#d8cbb0', 0.9));
  }
  const r = random(17);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7;
    const len = 0.3 + r() * 0.5;
    k.foliage([Math.cos(a) * 0.14, 0.12 - len / 2, Math.sin(a) * 0.14], [0.04, len / 2, 0.04], 40, 0.03, ['#3f6b35', '#5d8a43', '#7a9f4a'], 40 + i);
  }
  k.foliage([0, 0.18, 0], [0.14, 0.06, 0.14], 70, 0.03, ['#3f6b35', '#5d8a43'], 39);
  return k.group;
};

const olive: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.24, 0.42, 'cylinder');
  const bark = matte('#6b6255', 0.9);
  k.rod([0, top, 0], [0.04, 1.0, 0.02], 0.03, bark).rod([0.04, 1.0, 0.02], [-0.12, 1.4, 0], 0.02, bark).rod([0.04, 1.0, 0.02], [0.18, 1.45, 0.05], 0.02, bark);
  k.foliage([0.02, 1.55, 0.02], [0.42, 0.32, 0.42], 700, 0.03, ['#7d8c6a', '#9aa684', '#64735a'], 19);
  return k.group;
};

const birdOfParadise: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.24, 0.4, 'cylinder');
  const r = random(23);
  for (let i = 0; i < 9; i++) leafOn(k, PADDLE(), i % 2 ? '#2f5a2c' : '#3e6e35', [0, top, 0], i * 2.4, 0.15 + r() * 0.35, 0.6 + r() * 0.25, 0.5 + r() * 0.5);
  return k.group;
};

const rubberPlant: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, color, 0.18, 0.32);
  const r = random(29);
  for (let s = 0; s < 3; s++) {
    const tip: V3 = [Math.sin(s * 2.1) * 0.08, 1.05 + s * 0.18, Math.cos(s * 2.1) * 0.08];
    k.rod([0, top, 0], tip, 0.012, matte('#5a3a2a', 0.8));
    for (let i = 0; i < 7; i++) {
      const t = 0.3 + i / 9;
      const at: V3 = [tip[0] * t, top + (tip[1] - top) * t, tip[2] * t];
      leafOn(k, OVAL(), '#1f3b22', at, i * 2.3 + s, 0.9 + r() * 0.4, 0.22 + r() * 0.05);
    }
  }
  return k.group;
};

const bamboo: Builder = (color) => {
  const k = new Kit();
  k.box([0.9, 0.4, 0.32], [0, 0, 0], ceramic(color), 0.02);
  k.box([0.84, 0.01, 0.26], [0, 0.36, 0], matte(SOIL, 1), 0);
  const r = random(31);
  for (let i = 0; i < 9; i++) {
    const x = -0.36 + i * 0.09;
    const z = (r() - 0.5) * 0.16;
    const h = 1.5 + r() * 0.5;
    k.cyl(0.014, 0.016, h, [x, 0.36, z], matte('#8aa04a', 0.6), 8);
    for (let n = 1; n < 6; n++) k.cyl(0.018, 0.018, 0.012, [x, 0.36 + n * (h / 6), z], matte('#6f8a3a', 0.6), 8);
    k.foliage([x, 0.36 + h, z], [0.12, 0.2, 0.12], 40, 0.035, ['#5a8a3a', '#7aa84a'], 50 + i);
  }
  return k.group;
};

const bonsai: Builder = (color) => {
  const k = new Kit();
  k.box([0.32, 0.06, 0.22], [0, 0, 0], ceramic(color), 0.01);
  k.box([0.28, 0.005, 0.18], [0, 0.055, 0], matte('#5a6b3a', 1), 0);
  const bark = matte(BARK, 0.9);
  k.rod([0.02, 0.06, 0], [-0.04, 0.16, 0], 0.02, bark).rod([-0.04, 0.16, 0], [0.06, 0.24, 0.01], 0.014, bark).rod([0.06, 0.24, 0.01], [0.13, 0.26, 0], 0.01, bark);
  k.foliage([-0.06, 0.24, 0], [0.09, 0.04, 0.08], 120, 0.012, ['#3f6b35', '#2f5a2c'], 61).foliage([0.12, 0.29, 0], [0.07, 0.035, 0.06], 90, 0.012, ['#3f6b35', '#2f5a2c'], 62);
  return k.group;
};

const orchid: Builder = (color) => {
  const k = new Kit();
  const top = pot(k, '#f4f3ef', 0.07, 0.13, 'cylinder');
  for (let i = 0; i < 4; i++) leafOn(k, OVAL(), '#2f5a2c', [0, top, 0], i * 1.6, 1.35, 0.13);
  k.rod([0, top, 0], [0.02, 0.42, 0], 0.003, matte('#4a5d2e')).rod([0.02, 0.42, 0], [0.12, 0.47, 0], 0.003, matte('#4a5d2e'));
  for (let i = 0; i < 5; i++) {
    const at: V3 = [0.02 + i * 0.022, 0.42 + i * 0.012 - (i > 2 ? (i - 2) * 0.02 : 0), 0.01];
    for (let j = 0; j < 5; j++) k.part(PETAL(), leafMaterial(color), at, [1.6, 0, (j / 5) * Math.PI * 2], [0.04, 0.04, 0.04]);
  }
  return k.group;
};

const herbs: Builder = (color) => {
  const k = new Kit();
  k.box([0.5, 0.02, 0.16], [0, 0, 0], wood('#a87f55', 0.6), 0.004);
  [-0.16, 0, 0.16].forEach((x, i) => {
    const p = new Kit();
    pot(p, color, 0.065, 0.1);
    p.group.position.set(x, 0.02, 0);
    k.add(p.group);
    k.foliage([x, 0.17, 0], [0.06, 0.06, 0.06], 60, 0.018, [['#4f8a35', '#6aa848'], ['#5f7a4a', '#7a9a5a'], ['#3f6b35', '#2f5a2c']][i], 70 + i);
  });
  return k.group;
};

const pampas: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.09, 0], [0.13, 0.2], [0.07, 0.42], [0.06, 0.5], [0.065, 0.52]], [0, 0, 0], ceramic(color));
  const r = random(37);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7;
    const tip: V3 = [Math.sin(a) * (0.2 + r() * 0.15), 1.15 + r() * 0.3, Math.cos(a) * (0.2 + r() * 0.15)];
    k.rod([0, 0.45, 0], tip, 0.004, matte('#c9b58a', 0.9));
    k.ball(0.06, tip, matte('#e8dcc0', 1), [0.7, 2.4, 0.7]);
  }
  return k.group;
};

// ---- Garden ------------------------------------------------------------------

const birch: Builder = (color) => {
  const k = new Kit();
  const bark = matte('#e8e4da', 0.8);
  k.cyl(0.07, 0.12, 3.6, [0, 0, 0], bark, 12);
  for (let i = 0; i < 8; i++) k.cyl(0.075 + (0.12 - 0.075) * (1 - i / 8) + 0.002, 0.075 + (0.12 - 0.075) * (1 - i / 8) + 0.002, 0.04, [0, 0.4 + i * 0.4, 0], matte('#2c2a28', 0.9), 12);
  for (const [x, y, z] of [[0.6, 3.6, 0.2], [-0.5, 3.8, -0.3], [0.1, 4.2, 0.4]]) k.rod([0, 2.6, 0], [x, y, z], 0.03, bark);
  k.foliage([0, 4, 0], [0.95, 1.4, 0.95], 1300, 0.07, [color, '#8aac4a', '#5f8a35'], 41);
  return k.group;
};

const cypress: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.08, 0.1, 0.5, [0, 0, 0], matte(BARK, 1), 10);
  k.foliage([0, 2.1, 0], [0.45, 1.9, 0.45], 1400, 0.06, [color, '#1f3b28'], 43);
  return k.group;
};

const palmTree: Builder = () => {
  const k = new Kit();
  const bark = matte('#8a7558', 0.9);
  let prev: V3 = [0, 0, 0];
  for (let i = 1; i <= 8; i++) {
    const p: V3 = [Math.sin(i * 0.2) * 0.25 * (i / 8), i * 0.55, 0];
    k.rod(prev, p, 0.16 - i * 0.008, bark);
    k.cyl(0.17 - i * 0.008, 0.15 - i * 0.008, 0.05, [p[0], p[1] - 0.05, p[2]], matte('#6e5c44', 1), 12);
    prev = p;
  }
  for (let i = 0; i < 11; i++) frond(k, prev, i * 2.39, 0.6, 2.2, i % 2 ? '#4f7a32' : '#5f8a3a', 0.9);
  return k.group;
};

const fruitTree = (fruit: string, blossom = false): Builder => (color) => {
  const k = new Kit();
  const bark = matte('#5a4535', 1);
  k.cyl(0.09, 0.14, 1.4, [0, 0, 0], bark, 12);
  for (const [x, y, z] of [[0.7, 2.2, 0.2], [-0.6, 2.3, -0.3], [0.1, 2.6, 0.5], [-0.1, 2.5, -0.6]]) k.rod([0, 1.3, 0], [x, y, z], 0.045, bark);
  const greens = blossom ? [fruit, '#f6d4dc', '#e7a9b8'] : [color, '#5c7f34', '#3a5a22'];
  k.foliage([0, 2.45, 0], [1.3, 0.95, 1.3], 1300, 0.09, greens, 47);
  if (!blossom) {
    const r = random(53);
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2;
      const e = r() * 1.6 - 0.8;
      k.ball(0.045, [Math.cos(a) * 1.15 * Math.cos(e), 2.45 + Math.sin(e) * 0.85, Math.sin(a) * 1.15 * Math.cos(e)], matte(fruit, 0.4));
    }
  }
  return k.group;
};

const willow: Builder = (color) => {
  const k = new Kit();
  const bark = matte('#4e3b2b', 1);
  k.cyl(0.18, 0.28, 2.4, [0, 0, 0], bark, 14);
  const r = random(59);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const d = 1.1 + r() * 0.8;
    k.foliage([Math.cos(a) * d, 2.3, Math.sin(a) * d], [0.25, 1.4, 0.25], 160, 0.06, [color, '#9ab84a', '#6a8a35'], 60 + i);
  }
  k.foliage([0, 3.5, 0], [1.6, 0.8, 1.6], 900, 0.07, [color, '#9ab84a'], 59);
  return k.group;
};

const roseBush: Builder = (color) => {
  const k = new Kit();
  k.foliage([0, 0.45, 0], [0.5, 0.42, 0.5], 600, 0.045, ['#2f5a2c', '#3f6b35'], 67);
  const r = random(71);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const e = r() * 1.2 - 0.2;
    k.ball(0.04, [Math.cos(a) * 0.45 * Math.cos(e), 0.45 + Math.sin(e) * 0.4, Math.sin(a) * 0.45 * Math.cos(e)], matte(color, 0.7), [1, 0.8, 1]);
  }
  return k.group;
};

const lavender: Builder = (color) => {
  const k = new Kit();
  for (let i = 0; i < 4; i++) {
    const x = -0.6 + i * 0.4;
    k.foliage([x, 0.2, 0], [0.2, 0.18, 0.2], 140, 0.03, ['#7d8c6a', '#93a37f'], 73 + i);
    const r = random(80 + i);
    for (let j = 0; j < 22; j++) {
      const a = r() * Math.PI * 2;
      const d = r() * 0.17;
      const tip: V3 = [x + Math.cos(a) * d * 1.6, 0.55 + r() * 0.15, Math.sin(a) * d * 1.6];
      k.rod([x + Math.cos(a) * d * 0.5, 0.2, Math.sin(a) * d * 0.5], tip, 0.003, matte('#7d8c6a', 0.9));
      k.ball(0.014, tip, matte(color, 0.9), [1, 3.4, 1]);
    }
  }
  return k.group;
};

const grasses: Builder = (color) => {
  const k = new Kit();
  const r = random(89);
  for (let i = 0; i < 60; i++) leafOn(k, SWORD(), i % 3 ? color : '#c9b58a', [(r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3], r() * Math.PI * 2, 0.15 + r() * 0.55, 0.7 + r() * 0.5);
  return k.group;
};

const sunflowers: Builder = () => {
  const k = new Kit();
  const r = random(97);
  for (let i = 0; i < 5; i++) {
    const x = -0.5 + i * 0.25;
    const h = 1.4 + r() * 0.5;
    k.rod([x, 0, 0], [x, h, 0.05], 0.014, matte('#5a7a35', 0.8));
    for (let j = 0; j < 4; j++) leafOn(k, OVAL(), '#4a7a32', [x, 0.3 + j * 0.3, 0], j * 2.4, 1.2, 0.2);
    const head: V3 = [x, h, 0.06];
    k.cyl(0.08, 0.08, 0.03, head, matte('#4a3020', 1), 24, [Math.PI / 2 - 0.3, 0, 0]);
    for (let j = 0; j < 14; j++) k.part(PETAL(), leafMaterial('#e8b828'), [head[0], head[1], head[2] + 0.02], [-0.3, 0, (j / 14) * Math.PI * 2], [0.1, 0.1, 0.1]);
  }
  return k.group;
};

const vegBed: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.85);
  for (const z of [-0.6, 0.6]) k.box([2.4, 0.35, 0.05], [0, 0, z], m, 0.004);
  for (const x of [-1.18, 1.18]) k.box([0.05, 0.35, 1.2], [x, 0, 0], m, 0.004);
  k.box([2.3, 0.02, 1.15], [0, 0.31, 0], matte(SOIL, 1), 0);
  const rows: [string[], number, number][] = [[['#4f8a35', '#6aa848'], 0.08, 0.06], [['#3f6b35', '#7a9f4a'], 0.14, 0.12], [['#5f9a40', '#c0492f'], 0.1, 0.09]];
  rows.forEach(([cols, h, leaf], i) => {
    for (let j = 0; j < 7; j++) k.foliage([-0.96 + j * 0.32, 0.33 + h, -0.35 + i * 0.35], [0.11, h, 0.11], 50, leaf * 0.4, cols, 100 + i * 10 + j);
  });
  return k.group;
};

export const plantBuilders = {
  monstera, fiddleFig, snakePlant, palm, fern, cactus, succulents, hanging, olive, birdOfParadise, rubberPlant, bamboo, bonsai, orchid, herbs, pampas,
  birch, cypress, palmTree, appleTree: fruitTree('#c0392b'), cherryTree: fruitTree('#f2b8c6', true), willow, roseBush, lavender, grasses, sunflowers, vegBed,
};
