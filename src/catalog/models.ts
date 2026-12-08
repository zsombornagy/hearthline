import * as THREE from 'three';
import { craftBuilders } from './models/crafts';
import { gamingBuilders } from './models/gaming';
import { homeBuilders } from './models/home';
import { poolBuilders } from './models/pools';
import { terraceBuilders } from './models/terrace';
import { utilityBuilders } from './models/utility';
import { kidsBuilders } from './models/kids';
import { musicBuilders } from './models/music';
import { plantBuilders } from './models/plants';
import { wallBuilders } from './models/wall';
import { ceramic, fabric, glass, glow, Kit, matte, metal, mirrorGlass, stoneTop, wood } from './kit';

export type Builder = (color: string) => THREE.Group;
const OAK = '#a87f55';
const DARK = '#4a3526';
const BLACK = '#202225';
const WHITE = '#eeebe4';

const sofa = (width: number, seats: number): Builder => (color) => {
  const k = new Kit();
  const f = fabric(color);
  const inner = width - 0.4;
  k.legs(width, 0.92, 0.1, 0.025, wood(DARK), 0.08);
  k.box([width, 0.22, 0.92], [0, 0.1, 0], f, 0.05);
  k.box([width, 0.5, 0.22], [0, 0.3, -0.35], f, 0.09);
  for (const s of [-1, 1]) k.box([0.2, 0.34, 0.92], [s * (width / 2 - 0.1), 0.28, 0], f, 0.09);
  for (let i = 0; i < seats; i++) {
    const w = inner / seats;
    const x = -inner / 2 + w * (i + 0.5);
    k.box([w - 0.01, 0.16, 0.68], [x, 0.31, 0.11], f, 0.07);
    k.box([w - 0.02, 0.42, 0.18], [x, 0.45, -0.18], f, 0.085, [-0.16, 0, 0]);
  }
  k.box([0.38, 0.34, 0.12], [-inner / 2 + 0.22, 0.47, -0.02], fabric('#d9c9a8'), 0.055, [-0.25, 0.25, 0.08]);
  return k.group;
};

const diningChair: Builder = (color) => {
  const k = new Kit();
  const w = wood(color);
  k.legs(0.46, 0.46, 0.44, 0.022, w, 0.035);
  k.box([0.46, 0.04, 0.46], [0, 0.44, 0], w, 0.012);
  k.box([0.42, 0.045, 0.42], [0, 0.475, 0.01], fabric('#cfc6b6'), 0.02);
  for (const s of [-1, 1]) k.rod([s * 0.19, 0.46, -0.2], [s * 0.19, 0.9, -0.24], 0.019, w);
  k.box([0.43, 0.16, 0.03], [0, 0.72, -0.232], w, 0.012, [-0.09, 0, 0]);
  return k.group;
};

const table = (w: number, d: number, h: number): Builder => (color) => {
  const k = new Kit();
  const m = wood(color, 0.4);
  k.box([w, 0.04, d], [0, h - 0.04, 0], m, 0.012);
  k.box([w - 0.16, 0.07, d - 0.16], [0, h - 0.11, 0], m, 0.004);
  k.legs(w, d, h - 0.04, 0.036, m, 0.09);
  return k.group;
};

const roundTable = (r: number, h: number): Builder => (color) => {
  const k = new Kit();
  const m = wood(color, 0.4);
  k.cyl(r, r - 0.015, 0.035, [0, h - 0.035, 0], m, 48);
  k.cyl(0.035, 0.05, h - 0.06, [0, 0.025, 0], metal(BLACK, 0.45));
  k.cyl(r * 0.55, r * 0.6, 0.025, [0, 0, 0], metal(BLACK, 0.45), 40);
  return k.group;
};

/** Carcass with a grid of fronts and bar handles. */
function cabinet(k: Kit, w: number, h: number, d: number, y: number, cols: number, rows: number, m: THREE.Material, z = 0) {
  k.box([w, h, d - 0.02], [0, y, z - 0.01], m, 0.006);
  const fw = w / cols;
  const fh = h / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = -w / 2 + fw * (i + 0.5);
      const by = y + fh * j;
      k.box([fw - 0.008, fh - 0.008, 0.02], [x, by + 0.004, z + d / 2 - 0.01], m, 0.004);
      const tall = fh > fw * 1.4;
      const hx = tall ? x + (i % 2 === 0 ? 1 : -1) * (fw / 2 - 0.045) : x;
      k.box(tall ? [0.012, 0.18, 0.02] : [Math.min(0.14, fw * 0.4), 0.012, 0.02], [hx, by + (tall ? fh / 2 - 0.09 : fh - 0.06), z + d / 2 + 0.008], metal(), 0.004);
    }
  }
}

const storage = (w: number, h: number, d: number, cols: number, rows: number, legs = 0): Builder => (color) => {
  const k = new Kit();
  if (legs) k.legs(w, d, legs, 0.022, metal(BLACK, 0.45), 0.06);
  cabinet(k, w, h - legs - 0.025, d, legs, cols, rows, wood(color));
  k.box([w + 0.015, 0.025, d + 0.01], [0, h - 0.025, 0], wood(color, 0.4), 0.006);
  return k.group;
};

const counter = (w: number, extra?: 'sink' | 'hob'): Builder => (color) => {
  const k = new Kit();
  const m = matte(color, 0.45);
  k.box([w, 0.1, 0.52], [0, 0, -0.03], matte(BLACK, 0.8));
  if (extra === 'hob') {
    k.box([w, 0.76, 0.58], [0, 0.1, -0.01], metal('#aeb2b6', 0.35));
    k.box([w - 0.08, 0.48, 0.012], [0, 0.18, 0.29], matte('#0d0e10', 0.08, 0.4), 0.004);
    k.rod([-w / 2 + 0.08, 0.72, 0.32], [w / 2 - 0.08, 0.72, 0.32], 0.012, metal());
    for (let i = 0; i < 4; i++) k.cyl(0.018, 0.018, 0.02, [-0.18 + i * 0.12, 0.79, 0.29], metal(BLACK, 0.3), 16, [Math.PI / 2, 0, 0]);
  } else cabinet(k, w, 0.76, 0.6, 0.1, Math.max(1, Math.round(w / 0.6)), 1, m);
  const top = stoneTop();
  if (extra === 'sink') {
    const hole = 0.46;
    for (const s of [-1, 1]) k.box([(w - hole) / 2, 0.04, 0.63], [s * (w + hole) / 4, 0.86, 0], top, 0.004);
    k.box([hole, 0.04, 0.13], [0, 0.86, -0.25], top, 0.002).box([hole, 0.04, 0.1], [0, 0.86, 0.265], top, 0.002);
    k.box([hole, 0.01, 0.4], [0, 0.863, 0.015], metal('#8d9296', 0.35), 0.002);
    k.rod([0, 0.9, -0.23], [0, 1.18, -0.23], 0.016, metal()).rod([0, 1.18, -0.23], [0, 1.18, -0.06], 0.016, metal()).rod([0, 1.18, -0.06], [0, 1.12, -0.06], 0.014, metal());
  } else k.box([w, 0.04, 0.63], [0, 0.86, 0], extra === 'hob' ? metal('#aeb2b6', 0.35) : top, 0.004);
  if (extra === 'hob') {
    k.box([w - 0.04, 0.008, 0.52], [0, 0.9, 0], matte('#0b0c0e', 0.06, 0.3), 0.002);
    for (const [x, z, r] of [[-0.14, -0.12, 0.07], [0.14, -0.12, 0.09], [-0.14, 0.13, 0.09], [0.14, 0.13, 0.07]]) k.cyl(r, r, 0.002, [x, 0.908, z], matte('#2b2d31', 0.3), 40);
  }
  return k.group;
};

const island: Builder = (color) => {
  const k = new Kit();
  k.box([1.65, 0.1, 0.66], [0, 0, 0], matte(BLACK));
  cabinet(k, 1.7, 0.76, 0.72, 0.1, 3, 2, matte(color, 0.45));
  k.box([1.84, 0.05, 0.94], [0, 0.86, -0.06], stoneTop(), 0.008);
  return k.group;
};

const wallCabinet: Builder = (color) => {
  const k = new Kit();
  cabinet(k, 0.9, 0.7, 0.35, 0, 2, 1, matte(color, 0.45));
  return k.group;
};

const fridge: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.3, 0.8);
  k.box([0.72, 1.9, 0.66], [0, 0.02, -0.03], m, 0.02);
  k.box([0.72, 1.18, 0.05], [0, 0.73, 0.32], m, 0.015).box([0.72, 0.68, 0.05], [0, 0.03, 0.32], m, 0.015);
  k.rod([-0.28, 0.95, 0.38], [-0.28, 1.55, 0.38], 0.014, metal()).rod([-0.28, 0.35, 0.38], [-0.28, 0.62, 0.38], 0.014, metal());
  return k.group;
};

const stool: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.18, 0.17, 0.06, [0, 0.63, 0], fabric(color), 32);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    k.rod([Math.cos(a) * 0.12, 0.63, Math.sin(a) * 0.12], [Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19], 0.015, metal(BLACK, 0.4));
  }
  k.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.009, 10, 40).rotateX(Math.PI / 2).translate(0, 0.24, 0), metal(BLACK, 0.4)));
  return k.group;
};

const bed = (w: number): Builder => (color) => {
  const k = new Kit();
  const frame = wood(OAK);
  k.legs(w + 0.08, 2.12, 0.12, 0.035, frame, 0.08);
  k.box([w + 0.08, 0.22, 2.12], [0, 0.12, 0], frame, 0.02);
  k.box([w + 0.14, 0.78, 0.1], [0, 0.3, -1.05], fabric(color), 0.045);
  k.box([w, 0.2, 1.98], [0, 0.32, 0.02], fabric(WHITE), 0.07);
  k.box([w + 0.05, 0.1, 1.45], [0, 0.48, 0.29], fabric(color), 0.048);
  k.box([w + 0.06, 0.035, 0.3], [0, 0.575, -0.33], fabric(WHITE), 0.016);
  const pillows = w > 1.2 ? [-w / 4, w / 4] : [0];
  for (const x of pillows) k.box([Math.min(0.66, w - 0.2), 0.16, 0.4], [x, 0.52, -0.74], fabric('#f7f5ef'), 0.078, [-0.2, 0, 0]);
  k.box([w + 0.07, 0.025, 0.42], [0, 0.575, 0.7], fabric('#b88d62'), 0.012);
  return k.group;
};

const bookRow = (k: Kit, from: number, to: number, y: number, z: number, seed: number) => {
  const colors = ['#8c3f33', '#2f4a63', '#d6c8a9', '#4d6247', '#b98b3e', '#33302e', '#a8a29a'];
  let x = from;
  let i = seed;
  while (x < to) {
    const w = 0.022 + ((i * 7) % 5) * 0.006;
    const h = 0.18 + ((i * 11) % 7) * 0.012;
    if ((i * 13) % 17 !== 0) k.box([w - 0.002, h, 0.16], [x + w / 2, y, z], matte(colors[(i * 5) % colors.length], 0.7), 0.003);
    else x += 0.07;
    x += w;
    i++;
  }
};

const bookshelf: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  for (const s of [-1, 1]) k.box([0.03, 2, 0.32], [s * 0.485, 0, 0], m);
  k.box([0.94, 2, 0.012], [0, 0, -0.154], m, 0);
  for (let i = 0; i <= 5; i++) {
    const y = i === 5 ? 1.97 : 0.04 + i * 0.39;
    k.box([0.94, 0.028, 0.31], [0, y, 0], m);
    if (i < 5) bookRow(k, -0.45, i % 2 ? 0.2 : 0.4, y + 0.028, -0.02, i * 19 + 3);
  }
  k.lathe([[0.001, 0], [0.06, 0.01], [0.085, 0.09], [0.03, 0.19], [0.042, 0.22]], [0.33, 0.458, 0], ceramic('#c9714f'));
  return k.group;
};

const tvUnit: Builder = (color) => {
  const k = new Kit();
  k.legs(1.8, 0.42, 0.14, 0.018, metal(BLACK, 0.4), 0.08);
  cabinet(k, 1.8, 0.36, 0.42, 0.14, 3, 1, wood(color));
  k.box([0.34, 0.012, 0.2], [0, 0.5, -0.05], metal(BLACK, 0.35));
  k.box([0.06, 0.14, 0.025], [0, 0.51, -0.1], metal(BLACK, 0.35));
  k.box([1.35, 0.78, 0.035], [0, 0.6, -0.08], matte('#111214', 0.35), 0.008);
  k.box([1.32, 0.75, 0.004], [0, 0.615, -0.061], matte('#0a0d12', 0.08, 0.6), 0);
  return k.group;
};

const rug = (w: number, d: number): Builder => (color) => {
  const k = new Kit();
  k.box([w, 0.012, d], [0, 0, 0], fabric(color), 0.005);
  k.box([w - 0.24, 0.002, d - 0.24], [0, 0.012, 0], fabric('#e4ddcf'), 0);
  k.box([w - 0.32, 0.002, d - 0.32], [0, 0.0135, 0], fabric(color), 0);
  return k.group;
};

const shade = (color: string) => matte(color, 0.9);
const floorLamp: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.16, 0.17, 0.025, [0, 0, 0], metal(BLACK, 0.4)).cyl(0.012, 0.012, 1.45, [0, 0.025, 0], metal(color, 0.3));
  k.lathe([[0.22, 0], [0.15, 0.27]], [0, 1.36, 0], shade('#ece1cb'));
  k.ball(0.055, [0, 1.47, 0], glow());
  return k.group;
};
const tableLamp: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.07, 0.01], [0.095, 0.1], [0.05, 0.2], [0.012, 0.24], [0.01, 0.3]], [0, 0, 0], ceramic(color));
  k.lathe([[0.15, 0], [0.105, 0.17]], [0, 0.27, 0], shade('#ece1cb'));
  k.ball(0.035, [0, 0.34, 0], glow());
  return k.group;
};
const pendant: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.004, 0.004, 0.62, [0, 0.28, 0], matte(BLACK), 8).cyl(0.05, 0.05, 0.02, [0, 0.88, 0], metal(color));
  k.lathe([[0.26, 0], [0.22, 0.12], [0.12, 0.22], [0.02, 0.26]], [0, 0.04, 0], matte(color, 0.35, 0.7));
  k.ball(0.06, [0, 0.09, 0], glow('#ffd9a0', 2.4));
  return k.group;
};
const ceilingLight: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.22, 0.22, 0.035, [0, 0.045, 0], metal(color, 0.35), 40).cyl(0.2, 0.17, 0.045, [0, 0, 0], glow('#fff1d8', 1.4), 40);
  return k.group;
};
const wallLamp: Builder = (color) => {
  const k = new Kit();
  k.box([0.09, 0.14, 0.02], [0, 0.05, -0.07], metal(color)).rod([0, 0.12, -0.06], [0, 0.12, 0.03], 0.01, metal(color));
  k.lathe([[0.075, 0], [0.05, 0.13]], [0, 0.08, 0.03], shade('#ece1cb'));
  k.ball(0.028, [0, 0.13, 0.03], glow());
  return k.group;
};

const officeChair: Builder = (color) => {
  const k = new Kit();
  const f = fabric(color);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const x = Math.cos(a) * 0.3;
    const z = Math.sin(a) * 0.3;
    k.rod([0, 0.09, 0], [x, 0.065, z], 0.018, metal(BLACK, 0.35)).ball(0.03, [x, 0.03, z], matte(BLACK));
  }
  k.cyl(0.03, 0.03, 0.34, [0, 0.09, 0], metal());
  k.box([0.5, 0.09, 0.48], [0, 0.43, 0], f, 0.04);
  k.box([0.46, 0.6, 0.08], [0, 0.6, -0.24], f, 0.038, [-0.1, 0, 0]);
  k.rod([0, 0.46, -0.2], [0, 0.66, -0.27], 0.02, metal(BLACK, 0.35));
  for (const s of [-1, 1]) k.box([0.05, 0.03, 0.28], [s * 0.28, 0.68, -0.02], matte(BLACK), 0.012).rod([s * 0.27, 0.46, -0.04], [s * 0.28, 0.69, -0.04], 0.014, metal(BLACK, 0.35));
  return k.group;
};

const desk: Builder = (color) => {
  const k = new Kit();
  k.box([1.4, 0.035, 0.7], [0, 0.715, 0], wood(color, 0.4), 0.008);
  const m = metal(BLACK, 0.4);
  for (const s of [-1, 1]) k.box([0.04, 0.715, 0.04], [s * 0.65, 0, 0.3], m).box([0.04, 0.715, 0.04], [s * 0.65, 0, -0.3], m).box([0.04, 0.03, 0.6], [s * 0.65, 0.68, 0], m);
  cabinet(k, 0.4, 0.4, 0.6, 0.3, 1, 3, wood(color), 0);
  k.group.children.slice(-7).forEach((o) => (o.position.x += 0.42));
  return k.group;
};

const laptop: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.35);
  k.box([0.34, 0.016, 0.24], [0, 0, 0.02], m, 0.005).box([0.3, 0.002, 0.12], [0, 0.016, 0], matte(BLACK), 0);
  k.box([0.34, 0.23, 0.008], [0, 0.012, -0.125], m, 0.003, [-0.2, 0, 0]);
  k.box([0.32, 0.205, 0.002], [0, 0.026, -0.119], glow('#5c86b8', 0.5), 0, [-0.2, 0, 0]);
  return k.group;
};

const vase: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.055, 0.005], [0.085, 0.08], [0.06, 0.18], [0.028, 0.25], [0.042, 0.29]], [0, 0, 0], ceramic(color));
  for (const [x, z] of [[-0.06, 0.02], [0.05, -0.04], [0.02, 0.06]]) k.rod([0, 0.2, 0], [x, 0.46, z], 0.003, matte('#4b6135')).foliage([x, 0.47, z], [0.035, 0.03, 0.035], 16, 0.018, ['#e8d9a8'], 4);
  return k.group;
};

const bookStack: Builder = (color) => {
  const k = new Kit();
  [[0.26, '#d8ccb4', 0.08], [0.23, color, -0.12], [0.19, '#33363b', 0.2]].forEach(([w, c, a], i) => k.box([w as number, 0.03, (w as number) * 0.72], [0, i * 0.031, 0], matte(c as string, 0.7), 0.004, [0, a as number, 0]));
  return k.group;
};

const plant: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.13, 0], [0.19, 0.36], [0.17, 0.36], [0.16, 0.32]], [0, 0, 0], ceramic(color));
  k.cyl(0.165, 0.165, 0.01, [0, 0.31, 0], matte('#3d2c1f', 1));
  for (let i = 0; i < 5; i++) k.rod([0, 0.32, 0], [Math.cos(i * 2.4) * 0.12, 0.65 + i * 0.1, Math.sin(i * 2.4) * 0.12], 0.008, matte('#4a5d2e'));
  k.foliage([0, 0.86, 0], [0.32, 0.42, 0.32], 240, 0.06, ['#2f5a2c', '#47753a', '#5d8a43'], 7);
  return k.group;
};

const painting: Builder = (color) => {
  const k = new Kit();
  k.box([0.9, 0.65, 0.035], [0, 0, 0], wood(DARK), 0.006).box([0.84, 0.59, 0.006], [0, 0.03, 0.017], matte('#ede7da', 0.9), 0);
  k.box([0.62, 0.4, 0.003], [0, 0.125, 0.021], matte(color, 0.85), 0);
  k.cyl(0.11, 0.11, 0.002, [0.13, 0.27, 0.023], matte('#e1a955', 0.85), 40, [Math.PI / 2, 0, 0]);
  k.box([0.62, 0.12, 0.002], [0, 0.125, 0.0235], matte('#33473f', 0.85), 0);
  return k.group;
};

const mirror: Builder = (color) => {
  const k = new Kit();
  k.box([0.7, 0.95, 0.03], [0, 0, 0], metal(color, 0.35), 0.012).box([0.65, 0.9, 0.008], [0, 0.025, 0.016], mirrorGlass(), 0);
  return k.group;
};

const curtains: Builder = (color) => {
  const k = new Kit();
  const f = fabric(color);
  k.rod([-1.1, 2.36, 0], [1.1, 2.36, 0], 0.014, metal(BLACK, 0.4));
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.cyl(0.04, 0.052, 2.34, [s * (0.68 + i * 0.075), 0.01, (i % 2) * 0.025 - 0.012], f, 12);
  return k.group;
};

const fireplace: Builder = (color) => {
  const k = new Kit();
  const s = matte(color, 0.7);
  k.box([1.5, 0.08, 0.55], [0, 0, 0.02], stoneTop('concrete'));
  for (const x of [-0.55, 0.55]) k.box([0.28, 0.95, 0.4], [x, 0.08, -0.04], s, 0.012);
  k.box([0.82, 0.25, 0.4], [0, 0.78, -0.04], s).box([0.82, 0.7, 0.05], [0, 0.08, -0.215], matte('#17130f', 1));
  k.box([1.55, 0.07, 0.5], [0, 1.03, -0.01], wood(DARK, 0.4), 0.012).box([1.1, 1.65, 0.36], [0, 1.1, -0.06], s, 0.012);
  for (const [x, a] of [[-0.12, 0.35], [0.12, -0.3]]) k.cyl(0.05, 0.05, 0.42, [x, -0.06, 0], matte('#3b2517', 1), 10, [0, a, Math.PI / 2]);
  for (let i = 0; i < 5; i++) k.lathe([[0.05, 0], [0.035, 0.08], [0.001, 0.2 + (i % 3) * 0.05]], [-0.18 + i * 0.09, 0.17, -0.03], glow(i % 2 ? '#ff8a2a' : '#ffb347', 2.6));
  return k.group;
};

const toilet: Builder = (color) => {
  const k = new Kit();
  const c = ceramic(color);
  k.box([0.4, 0.38, 0.18], [0, 0.4, -0.24], c, 0.04).box([0.42, 0.04, 0.2], [0, 0.78, -0.24], c, 0.018);
  k.lathe([[0.001, 0], [0.13, 0], [0.11, 0.14], [0.19, 0.38], [0.2, 0.4], [0.15, 0.4], [0.1, 0.3], [0.001, 0.28]], [0, 0, 0.07], c, [0.95, 1, 1.25]);
  k.add(new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.024, 12, 48).rotateX(Math.PI / 2).scale(0.95, 0.5, 1.25).translate(0, 0.415, 0.07), c));
  return k.group;
};

const bathtub: Builder = (color) => {
  const k = new Kit();
  const c = ceramic(color);
  k.lathe([[0.001, 0], [0.3, 0.01], [0.38, 0.12], [0.42, 0.56], [0.4, 0.58], [0.37, 0.55], [0.32, 0.16], [0.001, 0.12]], [0, 0, 0], c, [2.05, 1, 0.95]);
  k.cyl(0.62, 0.62, 0.004, [0, 0.4, 0], glass(), 48).group.children.at(-1)!.scale.set(1.18, 1, 0.55);
  k.rod([-0.93, 0, -0.1], [-0.93, 0.82, -0.1], 0.018, metal()).rod([-0.93, 0.82, -0.1], [-0.74, 0.82, -0.05], 0.018, metal());
  return k.group;
};

const shower: Builder = (color) => {
  const k = new Kit();
  k.box([0.95, 0.06, 0.95], [0, 0, 0], ceramic(color), 0.012);
  k.box([0.015, 2, 0.93], [0.46, 0.06, 0], glass(), 0).box([0.6, 2, 0.015], [-0.16, 0.06, 0.46], glass(), 0);
  const m = metal();
  k.box([0.02, 0.02, 0.95], [0.46, 2.06, 0], m).box([0.62, 0.02, 0.02], [-0.16, 2.06, 0.46], m);
  k.rod([0, 0.9, -0.45], [0, 2.15, -0.45], 0.012, m).rod([0, 2.15, -0.45], [0, 2.15, -0.2], 0.012, m).cyl(0.12, 0.12, 0.02, [0, 2.12, -0.2], m, 32);
  k.cyl(0.04, 0.04, 0.004, [0, 0.06, 0], m);
  return k.group;
};

const vanity: Builder = (color) => {
  const k = new Kit();
  cabinet(k, 0.9, 0.48, 0.48, 0.32, 2, 1, wood(color));
  k.box([0.94, 0.04, 0.5], [0, 0.8, 0], stoneTop(), 0.006);
  k.lathe([[0.001, 0.012], [0.1, 0.014], [0.17, 0.12], [0.185, 0.125], [0.17, 0.09], [0.11, 0], [0.001, 0]], [0, 0.84, 0.02], ceramic(), [1.25, 1, 0.95]);
  k.rod([0, 0.84, -0.19], [0, 1.08, -0.19], 0.014, metal()).rod([0, 1.08, -0.19], [0, 1.07, -0.07], 0.012, metal());
  return k.group;
};

const tree: Builder = (color) => {
  const k = new Kit();
  const bark = matte('#4e3b2b', 1);
  k.cyl(0.11, 0.2, 2.1, [0, 0, 0], bark, 14);
  for (const [x, y, z] of [[0.8, 3.1, 0.2], [-0.7, 3.3, -0.4], [0.1, 3.8, 0.6], [-0.2, 3.5, -0.8]]) k.rod([0, 1.8, 0], [x, y, z], 0.055, bark);
  const greens = [color, '#587c34', '#33521f'];
  k.foliage([0, 3.55, 0], [1.55, 1.25, 1.55], 1500, 0.11, greens, 3).foliage([0.75, 3, 0.35], [0.8, 0.65, 0.8], 380, 0.11, greens, 5).foliage([-0.8, 3.15, -0.35], [0.85, 0.7, 0.85], 380, 0.11, greens, 9);
  return k.group;
};

const pine: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.08, 0.15, 1.2, [0, 0, 0], matte('#47342a', 1), 12);
  for (let i = 0; i < 7; i++) {
    const r = 1.15 - i * 0.14;
    k.foliage([0, 0.95 + i * 0.52, 0], [r, 0.3, r], 380 - i * 35, 0.085, [color, '#1e3b2a'], 11 + i);
  }
  return k.group;
};

const bush: Builder = (color) => new Kit().foliage([0, 0.4, 0], [0.55, 0.42, 0.55], 700, 0.055, [color, '#4c7032', '#2c471d'], 13).group;

const hedge: Builder = (color) => {
  const k = new Kit();
  k.box([1.15, 0.8, 0.35], [0, 0.04, 0], matte('#27391a', 1), 0.12);
  for (let i = 0; i < 4; i++) k.foliage([-0.45 + i * 0.3, 0.47, 0], [0.24, 0.5, 0.28], 260, 0.04, [color, '#2f4b1f'], 21 + i);
  return k.group;
};

const flowers: Builder = (color) => {
  const k = new Kit();
  k.box([1, 0.22, 0.4], [0, 0, 0], wood(OAK, 0.8), 0.015).box([0.94, 0.02, 0.34], [0, 0.21, 0], matte('#3d2c1f', 1));
  k.foliage([0, 0.28, 0], [0.47, 0.11, 0.17], 220, 0.04, ['#406330', '#55793c'], 31).foliage([0, 0.38, 0], [0.45, 0.08, 0.16], 90, 0.03, [color], 37);
  return k.group;
};

const lounger: Builder = (color) => {
  const k = new Kit();
  const w = wood(OAK, 0.7);
  k.legs(0.72, 1.8, 0.28, 0.025, w, 0.06).box([0.72, 0.05, 1.85], [0, 0.28, 0], w);
  k.box([0.64, 0.09, 1.2], [0, 0.33, 0.28], fabric(color), 0.042).box([0.64, 0.09, 0.75], [0, 0.53, -0.62], fabric(color), 0.042, [0.62, 0, 0]);
  return k.group;
};

const parasol: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.28, 0.3, 0.07, [0, 0, 0], stoneTop('concrete')).cyl(0.025, 0.025, 2.3, [0, 0.06, 0], wood(OAK));
  k.lathe([[1.35, 0], [0.9, 0.22], [0.02, 0.45]], [0, 1.98, 0], fabric(color));
  return k.group;
};

const fence: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.85);
  for (const x of [-0.72, 0.72]) k.box([0.1, 1.1, 0.1], [x, 0, 0], m);
  for (const y of [0.3, 0.8]) k.box([1.5, 0.08, 0.04], [0, y, 0], m);
  for (let i = 0; i < 9; i++) k.box([0.085, 0.95, 0.025], [-0.6 + i * 0.15, 0.08, 0.035], m);
  return k.group;
};

const pathLight: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.03, 0.03, 0.55, [0, 0, 0], metal(color, 0.45)).cyl(0.065, 0.065, 0.12, [0, 0.55, 0], glow('#ffd9a0', 2)).cyl(0.1, 0.085, 0.03, [0, 0.67, 0], metal(color, 0.45));
  return k.group;
};

export const builders = {
  ...wallBuilders,
  ...plantBuilders,
  ...kidsBuilders,
  ...musicBuilders,
  ...craftBuilders,
  ...gamingBuilders,
  ...poolBuilders,
  ...terraceBuilders,
  ...homeBuilders,
  ...utilityBuilders,
  sofa: sofa(2.3, 3), loveseat: sofa(1.7, 2), armchair: sofa(0.98, 1), coffeeTable: table(1.15, 0.62, 0.42), sideTable: roundTable(0.27, 0.55),
  tvUnit, bookshelf, rug: rug(2.6, 1.8), fireplace, diningTable: table(1.8, 0.95, 0.76), roundTable: roundTable(0.6, 0.75), diningChair,
  sideboard: storage(1.6, 0.8, 0.44, 4, 1, 0.14), counter: counter(0.6), counterWide: counter(1.2), sink: counter(1.2, 'sink'), stove: counter(0.62, 'hob'),
  fridge, island, wallCabinet, stool, bedDouble: bed(1.6), bedSingle: bed(0.95), nightstand: storage(0.48, 0.52, 0.4, 1, 2, 0.12),
  wardrobe: storage(1.5, 2.2, 0.6, 3, 1), dresser: storage(1.1, 0.85, 0.48, 2, 3, 0.1), toilet, bathtub, shower, vanity, desk, officeChair, laptop,
  floorLamp, tableLamp, pendant, ceilingLight, wallLamp, plant, vase, bookStack, painting, mirror, curtains, tree, pine, bush, hedge, flowers,
  patioTable: roundTable(0.5, 0.73), lounger, parasol, fence, pathLight,
};
export const COLORS = { OAK, DARK, BLACK, WHITE };
