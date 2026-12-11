/** Balconies, decks, terraces and things to put on them. */
import * as THREE from 'three';
import { SLAB } from '../../model/types';
import { fabric, glow, Kit, matte, metal, painted, wood } from '../kit';
import type { Builder } from '../kit';

type Rail = 'glass' | 'bars' | 'timber';
const RAIL_H = 1.05;

/**
 * A railing from a to b (plan x, z) standing on y. Rails run between the posts rather than through
 * them, and a run that meets another at a corner leaves that post to it, so no two faces coincide.
 */
function railing(k: Kit, a: [number, number], b: [number, number], y: number, style: Rail, color: string, ends = { start: true, end: true }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ang = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const frame = style === 'timber' ? wood(color, 0.6) : metal(color, 0.35);
  k.box([len - 0.05, 0.05, 0.07], [mid[0], y + RAIL_H - 0.05, mid[1]], frame, 0.01, [0, ang, 0]);
  const posts = Math.max(2, Math.ceil(len / 1.2) + 1);
  for (let i = 0; i < posts; i++) {
    if ((i === 0 && !ends.start) || (i === posts - 1 && !ends.end)) continue;
    const t = i / (posts - 1);
    k.box([0.05, RAIL_H, 0.05], [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t], frame, 0.008);
  }
  if (style === 'glass') {
    const g = new THREE.MeshPhysicalMaterial({ color: '#cfe3ea', roughness: 0.05, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    k.box([len - 0.06, RAIL_H - 0.2, 0.012], [mid[0], y + 0.08, mid[1]], g, 0, [0, ang, 0]);
  } else {
    const n = Math.floor(len / (style === 'bars' ? 0.11 : 0.14));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const at: [number, number, number] = [a[0] + (b[0] - a[0]) * t, y + 0.06, a[1] + (b[1] - a[1]) * t];
      if (style === 'bars') k.box([0.018, RAIL_H - 0.11, 0.018], at, frame, 0);
      else k.box([0.06, RAIL_H - 0.11, 0.025], at, frame, 0.004, [0, ang, 0]);
    }
    k.box([len - 0.05, 0.04, 0.04], [mid[0], y + 0.05, mid[1]], frame, 0.006, [0, ang, 0]);
  }
}

/** Boards running along x across a w × d area, top at y. */
function boards(k: Kit, w: number, d: number, y: number, color: string, z0 = 0) {
  const m = wood(color, 0.7);
  const n = Math.round(d / 0.145);
  for (let i = 0; i < n; i++) k.box([w, 0.028, d / n - 0.008], [0, y - 0.028, z0 - d / 2 + (i + 0.5) * (d / n)], m, 0.003);
}

/**
 * A balcony hung on the outside of a wall at floor level: the back (−z) meets the wall, a slab
 * matching the floor's thickness, decking and a railing round the three open sides.
 */
const balcony = (w: number, d: number, style: Rail, deck: string | null): Builder => (color) => {
  const k = new Kit();
  // The decking or paving is the top 3 cm; the slab stops below it.
  k.box([w, SLAB - 0.03, d], [0, -SLAB, 0], matte('#d8d4cc', 0.85), 0.01);
  if (deck) boards(k, w - 0.04, d - 0.04, 0.0, deck);
  else k.box([w - 0.02, 0.03, d - 0.02], [0, -0.03, 0], matte('#b9b2a6', 0.9), 0.004);
  for (const s of [-1, 1]) k.box([0.12, 0.12, 0.25], [s * (w / 2 - 0.25), -SLAB - 0.12, -d / 2 + 0.125], matte('#8d877d', 0.8), 0.01);
  const x = w / 2 - 0.04;
  const z = d / 2 - 0.04;
  railing(k, [-x, -d / 2 + 0.02], [-x, z], 0, style, color);
  railing(k, [-x, z], [x, z], 0, style, color, { start: false, end: true });
  railing(k, [x, z], [x, -d / 2 + 0.02], 0, style, color, { start: false, end: true });
  return k.group;
};

/** A rail across a French window, with no floor to step onto. */
const juliet: Builder = (color) => {
  const k = new Kit();
  k.box([1.5, 0.08, 0.2], [0, -0.08, 0], matte('#d8d4cc', 0.85), 0.01);
  railing(k, [-0.7, 0.05], [0.7, 0.05], 0, 'bars', color);
  for (const s of [-1, 1]) k.box([0.05, 0.05, 0.1], [s * 0.7, RAIL_H - 0.05, -0.06], metal(color, 0.35), 0.008);
  return k.group;
};

const deck = (w: number, d: number, h: number): Builder => (color) => {
  const k = new Kit();
  // Joists on footings, boards on top.
  const m = wood('#6b5340', 0.8);
  for (let i = 0; i < Math.ceil(w / 0.6) + 1; i++) k.box([0.05, h - 0.03, d - 0.04], [-w / 2 + 0.03 + i * ((w - 0.06) / Math.ceil(w / 0.6)), 0, 0], m, 0);
  k.box([w, h - 0.03, 0.03], [0, 0, d / 2 - 0.015], wood(color, 0.7), 0.004).box([0.03, h - 0.03, d - 0.06], [-w / 2 + 0.015, 0, -0.03], wood(color, 0.7), 0.004).box([0.03, h - 0.03, d - 0.06], [w / 2 - 0.015, 0, -0.03], wood(color, 0.7), 0.004);
  boards(k, w, d, h, color);
  return k.group;
};

const raisedDeck: Builder = (color) => {
  const k = new Kit();
  const w = 3.6;
  const d = 2.6;
  const h = 0.6;
  deck(w, d, h)(color).children.forEach((c) => k.add(c.clone()));
  for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) k.box([0.1, h - 0.03, 0.1], [x, 0, z], wood('#6b5340', 0.8), 0.01);
  // Steps down the front, and rails on the sides and either side of the steps.
  const m = wood(color, 0.7);
  for (let i = 0; i < 3; i++) k.box([1.2, h - (i + 1) * 0.18 + 0.02, 0.3], [0, 0, d / 2 + 0.15 + i * 0.3], m, 0.004);
  railing(k, [-w / 2 + 0.03, -d / 2], [-w / 2 + 0.03, d / 2 - 0.03], h, 'timber', color);
  railing(k, [w / 2 - 0.03, -d / 2], [w / 2 - 0.03, d / 2 - 0.03], h, 'timber', color);
  railing(k, [-w / 2 + 0.03, d / 2 - 0.03], [-0.65, d / 2 - 0.03], h, 'timber', color, { start: false, end: true });
  railing(k, [0.65, d / 2 - 0.03], [w / 2 - 0.03, d / 2 - 0.03], h, 'timber', color, { start: true, end: false });
  // Centre the deck and its steps on the item.
  k.group.children.forEach((c) => (c.position.z -= 0.45));
  return k.group;
};

const terrace: Builder = (color) => {
  const k = new Kit();
  const w = 5;
  const d = 4;
  k.box([w, 0.06, d], [0, 0, 0], matte('#8d877d', 0.9), 0);
  const base = new THREE.Color(color);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) {
    const c = base.clone().offsetHSL(0, 0, (((i * 7 + j * 13) % 5) - 2) * 0.015);
    k.box([0.49, 0.04, 0.49], [-w / 2 + 0.25 + i * 0.5, 0.06, -d / 2 + 0.25 + j * 0.5], matte(`#${c.getHexString()}`, 0.85), 0.006);
  }
  return k.group;
};

const pergola: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.65);
  for (const x of [-1.7, 1.7]) for (const z of [-1.2, 1.2]) k.box([0.12, 2.5, 0.12], [x, 0, z], m, 0.01).box([0.25, 0.06, 0.25], [x, 0, z], matte('#6b6c70', 0.6), 0.01);
  for (const z of [-1.2, 1.2]) k.box([3.9, 0.18, 0.08], [0, 2.4, z], m, 0.008);
  for (let i = 0; i < 11; i++) k.box([0.05, 0.12, 2.9], [-1.75 + i * 0.35, 2.58, 0], m, 0.005);
  return k.group;
};

const firePit: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.45, 0], [0.5, 0.05], [0.5, 0.35], [0.38, 0.35], [0.38, 0.12], [0.001, 0.12]], [0, 0, 0], matte(color, 0.9));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.rod([Math.cos(a) * 0.22, 0.15, Math.sin(a) * 0.22], [-Math.cos(a) * 0.08, 0.28, -Math.sin(a) * 0.08], 0.035, wood('#3a2a1a', 0.9));
  }
  k.lathe([[0.18, 0], [0.12, 0.18], [0.04, 0.38], [0.001, 0.42]], [0, 0.15, 0], glow('#ff8a3a', 2.2));
  return k.group;
};

const bbq: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.4, 0.4);
  k.box([0.6, 0.12, 0.5], [0, 0.75, 0], m, 0.02);
  k.lathe([[0.3, 0], [0.31, 0.08], [0.25, 0.2], [0.001, 0.24]], [0, 0.87, 0], m, [1, 1, 0.8]);
  k.rod([-0.12, 1.12, 0.22], [0.12, 1.12, 0.22], 0.012, metal('#c8cbce', 0.3));
  for (const s of [-1, 1]) k.box([0.28, 0.03, 0.45], [s * 0.45, 0.8, 0], metal('#c8cbce', 0.3), 0.006);
  for (const x of [-0.25, 0.25]) for (const z of [-0.2, 0.2]) k.box([0.03, 0.75, 0.03], [x, 0, z], m, 0.006);
  k.box([0.5, 0.02, 0.4], [0, 0.2, 0], m, 0.004);
  for (const z of [-0.2, 0.2]) k.cyl(0.06, 0.06, 0.03, [0.27, 0.06 - 0.015, z], matte('#202225'), 16, [0, 0, Math.PI / 2]);
  return k.group;
};

const outdoorSofa: Builder = (color) => {
  const k = new Kit();
  const frame = matte('#5d5a55', 0.85);
  // Woven-look base, deep seat cushions, an L.
  k.box([2.4, 0.38, 0.85], [0, 0.02, -0.6], frame, 0.04).box([0.85, 0.38, 1.275], [-0.78, 0.02, 0.4625], frame, 0.04);
  k.box([2.3, 0.14, 0.75], [0, 0.4, -0.6], fabric(color), 0.06).box([0.75, 0.14, 1.25], [-0.78, 0.4, 0.42], fabric(color), 0.06);
  k.box([2.4, 0.4, 0.14], [0, 0.4, -0.96], frame, 0.04).box([0.14, 0.4, 1.86], [-1.13, 0.4, 0.07], frame, 0.04);
  for (let i = 0; i < 4; i++) k.box([0.5, 0.4, 0.14], [-0.4 + i * 0.5, 0.52, -0.84], fabric(color), 0.06, [-0.15, 0, 0]);
  k.box([0.9, 0.35, 0.6], [0.5, 0, 0.3], wood('#a87f55', 0.7), 0.02);
  return k.group;
};

const bistroSet: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.45);
  k.cyl(0.3, 0.3, 0.02, [0, 0.72, 0], m, 32).rod([0, 0, 0], [0, 0.72, 0], 0.018, m).cyl(0.2, 0.22, 0.02, [0, 0, 0], m, 24);
  for (const s of [-1, 1]) {
    const z = s * 0.55;
    k.cyl(0.2, 0.2, 0.02, [0, 0.45, z], m, 24);
    for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) k.rod([dx, 0, z + dz], [dx * 0.8, 0.45, z + dz * 0.8], 0.01, m);
    const back = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 6, 24, Math.PI).translate(0, 0.62, 0).rotateY(0), m);
    back.position.z = z + s * 0.16;
    back.castShadow = true;
    k.add(back);
    for (const x of [-0.18, 0.18]) k.rod([x, 0.45, z + s * 0.16], [x, 0.62, z + s * 0.16], 0.01, m);
  }
  return k.group;
};

const railPlanter: Builder = (color) => {
  const k = new Kit();
  k.box([0.8, 0.18, 0.22], [0, 0, 0], painted(color, 0.6), 0.02);
  for (let i = 0; i < 7; i++) k.ball(0.07 + (i % 3) * 0.015, [-0.33 + i * 0.11, 0.2, (i % 2) * 0.05 - 0.02], matte(['#d9566b', '#e8c04a', '#f4f1ea', '#8f6fc2'][i % 4], 0.8));
  for (let i = 0; i < 9; i++) k.ball(0.06, [-0.36 + i * 0.09, 0.17, -0.05 + (i % 3) * 0.05], matte('#4f7a32', 0.85));
  return k.group;
};

export const terraceBuilders = {
  balcony: balcony(3, 1.5, 'glass', '#a87f55'), balconyBars: balcony(2.4, 1.2, 'bars', null), balconyTimber: balcony(4.5, 1.8, 'timber', '#8c6a4a'), juliet,
  deck: deck(4, 3, 0.12), raisedDeck, terrace, pergola, firePit, bbq, outdoorSofa, bistroSet, railPlanter,
};
