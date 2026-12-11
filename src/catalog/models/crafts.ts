/** Workshops and studios: pottery, woodwork, sewing, painting and making. */
import { ceramic, fabric, glow, Kit, matte, metal, painted, type V3, wood } from '../kit';
import type { Builder } from '../kit';

const BLACK = '#202225';
const CLAY = '#b98a6a';
const STEEL = () => metal('#b8bcc0', 0.35);
const ROT_X: V3 = [Math.PI / 2, 0, 0];

/** A thrown pot of radius r and height h, from a few profile points. */
function thrown(k: Kit, at: V3, r: number, h: number, color: string, kind = 0) {
  const profiles: [number, number][][] = [
    [[0.001, 0], [r * 0.7, 0], [r, h * 0.45], [r * 0.6, h * 0.9], [r * 0.7, h]],
    [[0.001, 0], [r * 0.8, 0], [r, h * 0.3], [r * 0.95, h], [r * 0.85, h]],
    [[0.001, 0], [r * 0.5, 0], [r, h * 0.6], [r * 0.3, h * 0.85], [r * 0.25, h], [r * 0.32, h]],
  ];
  k.lathe(profiles[kind % profiles.length], at, color === CLAY ? matte(CLAY, 0.95) : ceramic(color));
}

const potteryWheel: Builder = (color) => {
  const k = new Kit();
  k.box([0.6, 0.35, 0.55], [0, 0, 0], matte(color, 0.5), 0.03);
  k.lathe([[0.25, 0], [0.3, 0.02], [0.3, 0.1], [0.27, 0.1], [0.24, 0.03], [0.001, 0.03]], [0, 0.35, 0], matte('#d8d2c4', 0.4));
  k.cyl(0.15, 0.15, 0.02, [0, 0.39, 0], STEEL(), 40);
  thrown(k, [0, 0.41, 0], 0.08, 0.15, CLAY, 1);
  k.box([0.06, 0.03, 0.18], [0.18, 0, 0.36], matte(BLACK, 0.5), 0.01, [-0.2, 0, 0]);
  // A low stool for the potter.
  k.cyl(0.17, 0.17, 0.04, [0, 0.42, 0.62], wood('#a87f55'), 24);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.rod([Math.cos(a) * 0.1, 0.42, 0.62 + Math.sin(a) * 0.1], [Math.cos(a) * 0.16, 0, 0.62 + Math.sin(a) * 0.16], 0.014, wood('#a87f55'));
  }
  return k.group;
};

const kiln: Builder = (color) => {
  const k = new Kit();
  k.box([0.75, 0.25, 0.75], [0, 0, 0], STEEL(), 0.01);
  for (const x of [-0.33, 0.33]) for (const z of [-0.33, 0.33]) k.box([0.04, 0.25, 0.04], [x, 0, z], matte(BLACK, 0.5));
  // An octagonal body with steel bands.
  k.cyl(0.38, 0.38, 0.65, [0, 0.25, 0], matte(color, 0.6), 8);
  for (const y of [0.3, 0.55, 0.82]) k.cyl(0.385, 0.385, 0.03, [0, y, 0], STEEL(), 8);
  k.cyl(0.39, 0.39, 0.06, [0, 0.9, 0], STEEL(), 8);
  k.box([0.06, 0.04, 0.2], [0, 0.96, 0.25], STEEL(), 0.01);
  k.box([0.22, 0.32, 0.12], [0.45, 0.4, 0], matte('#2a2b2e', 0.5), 0.01).box([0.1, 0.04, 0.005], [0.45, 0.62, 0.062], glow('#ff6a3a', 1.2), 0.002);
  return k.group;
};

const wedgingTable: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.7);
  k.legs(1.2, 0.7, 0.8, 0.035, m, 0.06);
  k.box([1.2, 0.08, 0.7], [0, 0.8, 0], matte('#c9c3b5', 0.95), 0.008);
  k.box([1.1, 0.03, 0.6], [0, 0.3, 0], m, 0.004);
  k.box([0.3, 0.15, 0.2], [-0.25, 0.88, 0], matte(CLAY, 0.95), 0.05);
  k.box([0.25, 0.12, 0.2], [0.25, 0.33, 0], matte('#6b6c70', 0.7), 0.02);
  k.rod([0.3, 0.89, -0.2], [0.5, 0.89, -0.15], 0.004, STEEL());
  return k.group;
};

const dryingRack: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.7);
  for (const x of [-0.58, 0.58]) for (const z of [-0.18, 0.18]) k.box([0.04, 1.8, 0.04], [x, 0, z], m);
  for (let i = 0; i < 5; i++) {
    const y = 0.1 + i * 0.4;
    k.box([1.2, 0.025, 0.4], [0, y, 0], m, 0.003);
    for (let j = 0; j < 5; j++) {
      const glazed = i < 2 ? CLAY : ['#3f5a66', '#e9e4da', '#b86a4c', '#7a8b6a', '#2c2d30'][(i + j) % 5];
      thrown(k, [-0.45 + j * 0.22, y + 0.025, (j % 2) * 0.06 - 0.03], 0.05 + ((i + j) % 3) * 0.01, 0.1 + ((i * j) % 3) * 0.04, glazed, i + j);
    }
  }
  return k.group;
};

const workbench: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.6);
  k.legs(1.8, 0.7, 0.86, 0.045, m, 0.08);
  k.box([1.8, 0.06, 0.7], [0, 0.86, 0], wood('#c9a77a', 0.6), 0.006);
  k.box([1.7, 0.03, 0.6], [0, 0.18, 0], m, 0.004);
  // A vice, a few tools and offcuts.
  k.box([0.18, 0.12, 0.12], [0.75, 0.82, 0.38], matte('#3f6b57', 0.5), 0.01).rod([0.75, 0.86, 0.45], [0.75, 0.86, 0.6], 0.01, STEEL());
  k.box([0.3, 0.04, 0.08], [-0.4, 0.92, 0.1], wood('#d4bd98', 0.6), 0.004).box([0.5, 0.02, 0.1], [-0.2, 0.92, -0.15], wood('#d4bd98', 0.6), 0.003, [0, 0.3, 0]);
  k.box([0.28, 0.1, 0.08], [0.2, 0.92, -0.1], matte('#e3b04b', 0.5), 0.015).box([0.04, 0.04, 0.12], [0.33, 0.95, -0.1], matte(BLACK), 0.008);
  k.box([0.5, 0.25, 0.3], [-0.4, 0.21, 0], matte('#c0492f', 0.5), 0.015);
  return k.group;
};

const pegboard: Builder = (color) => {
  const k = new Kit();
  k.box([1.2, 0.8, 0.02], [0, 0, -0.04], painted(color, 0.85), 0.004);
  for (let x = 0; x < 20; x++) for (let y = 0; y < 13; y++) if ((x + y) % 2 === 0) k.cyl(0.004, 0.004, 0.002, [-0.57 + x * 0.06, 0.04 + y * 0.06, -0.029], matte('#2a2520', 1), 6, ROT_X);
  const hang = (x: number, y: number, len: number, head: [number, number, number], c: string, m = matte(BLACK, 0.5)) => {
    k.rod([x, y, -0.03], [x, y, 0.0], 0.004, STEEL());
    k.box([0.025, len, 0.02], [x, y - len, 0.0], m, 0.006);
    k.box(head, [x, y - len - head[1], 0.0], matte(c, 0.4), 0.006);
  };
  hang(-0.45, 0.7, 0.18, [0.12, 0.06, 0.04], '#8d9296', STEEL());
  hang(-0.3, 0.7, 0.2, [0.04, 0.05, 0.03], '#e85a4f');
  hang(-0.18, 0.7, 0.22, [0.02, 0.04, 0.02], '#e3b04b');
  hang(-0.06, 0.7, 0.22, [0.02, 0.04, 0.02], '#4fa3d9');
  k.box([0.35, 0.12, 0.005], [0.25, 0.55, 0.0], STEEL(), 0.004).box([0.06, 0.12, 0.03], [0.07, 0.55, 0.0], wood('#4a3526'), 0.008);
  for (let i = 0; i < 5; i++) k.rod([0.12 + i * 0.07, 0.3, -0.02], [0.12 + i * 0.07, 0.15, 0.02], 0.006, matte(['#e85a4f', '#e3b04b', '#4fa3d9', '#5bb86a', '#26272a'][i], 0.4));
  k.cyl(0.07, 0.07, 0.03, [-0.35, 0.18, 0.0], matte('#e3b04b', 0.5), 24, ROT_X);
  return k.group;
};

const sewingTable: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  k.box([1.2, 0.03, 0.6], [0, 0.72, 0], m, 0.005);
  for (const x of [-0.57, 0.57]) k.box([0.04, 0.72, 0.55], [x, 0, 0], m, 0.004);
  // The machine.
  const w = matte('#f4f3ef', 0.35);
  k.box([0.42, 0.07, 0.18], [-0.05, 0.75, 0], w, 0.02).box([0.1, 0.22, 0.16], [0.12, 0.82, 0], w, 0.02).box([0.38, 0.08, 0.15], [-0.02, 1.02, 0], w, 0.02);
  k.box([0.06, 0.09, 0.08], [-0.18, 0.95, 0], w, 0.01).rod([-0.18, 0.95, 0], [-0.18, 0.82, 0], 0.004, STEEL());
  k.cyl(0.05, 0.05, 0.02, [0.19, 1.01, 0.06], matte('#c0492f', 0.5), 20, ROT_X);
  k.box([0.6, 0.004, 0.4], [-0.1, 0.75, 0.05], fabric('#6a7fb0'), 0, [0, 0.2, 0]);
  for (let i = 0; i < 4; i++) k.cyl(0.015, 0.015, 0.05, [0.35 + i * 0.045, 0.75, -0.18], matte(['#e85a4f', '#e3b04b', '#5bb86a', '#9b6ad6'][i], 0.6), 12);
  k.box([0.42, 0.04, 0.42], [0, 0.45, 0.55], fabric('#3d4b63'), 0.015).legs(0.4, 0.4, 0.45, 0.015, m, 0.03);
  k.group.children.slice(-4).forEach((o) => (o.position.z += 0.55));
  return k.group;
};

const paintEasel: Builder = (color) => {
  const k = new Kit();
  const m = wood('#a87f55', 0.7);
  k.rod([0, 0, -0.3], [0, 1.9, 0.0], 0.02, m);
  for (const s of [-1, 1]) k.rod([s * 0.35, 0, 0.2], [s * 0.05, 1.8, 0.0], 0.02, m);
  k.box([0.75, 0.04, 0.08], [0, 0.65, 0.08], m, 0.006, [0.12, 0, 0]);
  k.box([0.7, 0.9, 0.03], [0, 0.69, 0.1], matte('#f4f1ea', 0.7), 0.004, [-0.12, 0, 0]);
  k.box([0.62, 0.55, 0.002], [0, 0.85, 0.135], matte(color, 0.85), 0, [-0.12, 0, 0]);
  k.box([0.3, 0.2, 0.002], [0.1, 1.05, 0.12], matte('#e3b04b', 0.85), 0, [-0.12, 0, 0]);
  // A trolley of paints beside it.
  k.box([0.35, 0.65, 0.3], [0.6, 0, 0.1], matte('#e8e4da', 0.5), 0.01);
  for (let i = 0; i < 5; i++) k.cyl(0.02, 0.02, 0.08, [0.48 + i * 0.06, 0.65, 0.05], matte(['#c0492f', '#e3b04b', '#3d5a73', '#5bb86a', '#f4f1ea'][i], 0.4), 12);
  k.cyl(0.04, 0.035, 0.12, [0.68, 0.65, 0.18], matte('#8d9296', 0.5), 16);
  for (let i = 0; i < 4; i++) k.rod([0.68 + (i - 1.5) * 0.012, 0.72, 0.18], [0.68 + (i - 1.5) * 0.03, 0.9, 0.18 + (i % 2) * 0.02], 0.004, wood('#c9a77a'));
  return k.group;
};

const draftingTable: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.45);
  for (const x of [-0.5, 0.5]) k.rod([x, 0, -0.3], [x, 0.85, 0], 0.018, m).rod([x, 0, 0.3], [x, 0.85, 0], 0.018, m);
  k.box([1.2, 0.03, 0.8], [0, 0.85, 0], wood('#d4bd98', 0.5), 0.005, [0.35, 0, 0]);
  k.box([1.0, 0.002, 0.6], [0, 0.88, -0.01], matte('#f4f1ea', 0.8), 0, [0.35, 0, 0]);
  k.box([1.1, 0.02, 0.03], [0, 0.73, 0.38], matte(BLACK, 0.4), 0.005, [0.35, 0, 0]);
  k.rod([0.45, 0.85, -0.25], [0.45, 1.25, -0.1], 0.006, m).rod([0.45, 1.25, -0.1], [0.3, 1.15, 0.05], 0.006, m);
  k.lathe([[0.07, 0], [0.04, 0.08]], [0.3, 1.05, 0.05], matte(color, 0.4));
  return k.group;
};

const loom: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.65);
  for (const x of [-0.6, 0.6]) {
    k.box([0.06, 1.4, 0.06], [x, 0, -0.4], m).box([0.06, 0.95, 0.06], [x, 0, 0.4], m);
    k.box([0.06, 0.06, 0.86], [x, 0.9, 0], m);
  }
  // Rollers lie across the frame; cyl() centres a rotated cylinder half its length above `at`.
  for (const [y, z] of [[1.35, -0.4], [0.9, 0.4], [0.3, -0.4]] as const) k.cyl(0.04, 0.04, 1.2, [0, y - 0.6, z], m, 12, [0, 0, -Math.PI / 2]);
  for (let i = 0; i < 40; i++) k.rod([-0.5 + i * 0.025, 1.35, -0.4], [-0.5 + i * 0.025, 0.92, 0.4], 0.0015, matte('#f4f1ea', 0.8));
  k.box([1.0, 0.004, 0.3], [0, 0.93, 0.22], fabric('#8c3f33'), 0, [-0.03, 0, 0]);
  k.box([1.1, 0.12, 0.05], [0, 1.0, 0.05], m, 0.006);
  k.box([0.6, 0.04, 0.3], [0, 0.5, 0.75], m, 0.006).legs(0.6, 0.3, 0.5, 0.02, m, 0.04);
  k.group.children.slice(-4).forEach((o) => (o.position.z += 0.75));
  return k.group;
};

const toolChest: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.35, 0.3);
  k.box([0.7, 1.0, 0.46], [0, 0.08, 0], m, 0.01);
  for (const x of [-0.3, 0.3]) for (const z of [-0.18, 0.18]) k.cyl(0.04, 0.04, 0.03, [x, 0.04, z], matte(BLACK, 0.6), 16, [0, 0, Math.PI / 2]);
  for (let i = 0; i < 7; i++) {
    const h = i < 2 ? 0.2 : 0.1;
    const y = i < 2 ? 0.1 + i * 0.21 : 0.52 + (i - 2) * 0.11;
    k.box([0.66, h - 0.01, 0.01], [0, y, 0.23], m, 0.003).box([0.4, 0.015, 0.02], [0, y + h - 0.04, 0.245], STEEL(), 0.004);
  }
  k.box([0.72, 0.03, 0.48], [0, 1.08, 0], matte('#2a2b2e', 0.8), 0.006);
  return k.group;
};

const printer3d: Builder = (color) => {
  const k = new Kit();
  k.box([0.4, 0.06, 0.4], [0, 0, 0], matte(BLACK, 0.5), 0.01);
  for (const x of [-0.18, 0.18]) k.box([0.03, 0.45, 0.03], [x, 0.06, -0.15], matte(color, 0.4), 0.004);
  k.box([0.4, 0.03, 0.04], [0, 0.42, -0.15], matte(color, 0.4), 0.004).box([0.06, 0.08, 0.06], [0.04, 0.34, -0.1], matte(BLACK, 0.4), 0.008);
  k.box([0.28, 0.01, 0.28], [0, 0.1, 0.02], matte('#8d9296', 0.3, 0.5), 0.002);
  k.cyl(0.03, 0.05, 0.1, [0, 0.11, 0.02], matte('#e85a4f', 0.4), 6);
  k.cyl(0.08, 0.08, 0.06, [0.17, 0.5, -0.12], matte('#4fa3d9', 0.5), 24, [0, 0, Math.PI / 2]);
  return k.group;
};

const utilitySink: Builder = (color) => {
  const k = new Kit();
  const c = ceramic(color);
  k.legs(0.6, 0.5, 0.6, 0.02, STEEL(), 0.04);
  k.lathe([[0.001, 0], [0.24, 0], [0.28, 0.3], [0.3, 0.3], [0.3, 0.28]], [0, 0.6, 0], c, [1, 1, 0.82]);
  k.rod([0, 0.9, -0.22], [0, 1.2, -0.22], 0.016, STEEL()).rod([0, 1.2, -0.22], [0, 1.2, -0.05], 0.014, STEEL());
  k.cyl(0.13, 0.11, 0.22, [0.2, 0, 0.1], matte('#4fa3d9', 0.6), 20);
  return k.group;
};

const craftCabinet: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  // An open carcass, so what is on the shelves shows: sides, dividers, shelves and a back.
  for (const x of [-0.49, -0.163, 0.163, 0.49]) k.box([0.02, 1.8, 0.4], [x, 0, 0], m, 0.004);
  for (let r = 0; r <= 4; r++) k.box([1.0, 0.02, 0.4], [0, r * 0.445, 0], m, 0.003);
  k.box([0.96, 1.78, 0.01], [0, 0.01, -0.195], matte('#2a2520', 0.9), 0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    // Balls of yarn and rolls of fabric.
    const x = -0.327 + c * 0.327;
    const y = 0.02 + r * 0.445;
    if (r % 2 === 0) for (let i = 0; i < 3; i++) k.ball(0.05, [x - 0.08 + i * 0.08, y + 0.05, 0.05], fabric(['#c0492f', '#e3b04b', '#6a7fb0', '#7a8b4f', '#d98c9a'][(r + c + i) % 5]));
    else for (let i = 0; i < 3; i++) k.box([0.07, 0.3, 0.3], [x - 0.08 + i * 0.08, y, 0.02], fabric(['#e8e2d6', '#3d4b63', '#b98d6a', '#8c4a3c'][(r + c + i) % 4]), 0.02);
  }
  return k.group;
};

export const craftBuilders = {
  potteryWheel, kiln, wedgingTable, dryingRack, workbench, pegboard, sewingTable, paintEasel, draftingTable, loom, toolChest, printer3d, utilitySink, craftCabinet,
};
