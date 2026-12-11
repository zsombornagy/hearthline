/** More living, dining and bedroom furniture. */
import * as THREE from 'three';
import { fabric, glass, Kit, matte, metal, painted, wood } from '../kit';
import type { Builder } from '../kit';

const OAK = '#a87f55';
const DARK = '#4a3526';
const WHITE = '#eeebe4';
const BRASS = () => metal('#c9a25e', 0.3);

/** A seat run of width w and depth d at the origin, back along −z. */
function seatRun(k: Kit, w: number, d: number, f: THREE.Material, cushions: number, back = true) {
  k.box([w, 0.22, d], [0, 0.1, 0], f, 0.05);
  if (back) k.box([w, 0.5, 0.22], [0, 0.3, -d / 2 + 0.11], f, 0.09);
  const inner = w - 0.04;
  for (let i = 0; i < cushions; i++) {
    const cw = inner / cushions;
    const x = -inner / 2 + cw * (i + 0.5);
    k.box([cw - 0.01, 0.16, d - (back ? 0.26 : 0.04)], [x, 0.31, back ? 0.11 : 0], f, 0.07);
    if (back) k.box([cw - 0.02, 0.42, 0.18], [x, 0.45, -d / 2 + 0.28], f, 0.085, [-0.16, 0, 0]);
  }
}

const cornerSofa: Builder = (color) => {
  const k = new Kit();
  const f = fabric(color);
  // A long run along the back, a chaise end coming forward on the right.
  const run = new Kit();
  seatRun(run, 2.0, 0.95, f, 2);
  run.group.position.x = -0.45;
  k.add(run.group);
  const end = new Kit();
  seatRun(end, 0.95, 1.95, f, 1, false);
  end.box([0.95, 0.5, 0.22], [0, 0.3, -0.865], f, 0.09);
  end.group.position.set(1.02, 0, 0.5);
  k.add(end.group);
  k.box([0.22, 0.34, 0.95], [-1.56, 0.28, 0], f, 0.09);
  k.box([0.22, 0.34, 1.95], [1.6, 0.28, 0.5], f, 0.09);
  k.legs(3.4, 0.9, 0.1, 0.02, wood(DARK), 0.1);
  for (const [x, z] of [[1.0, 1.35], [0.6, 1.35]]) k.cyl(0.02, 0.014, 0.1, [x, 0, z], wood(DARK), 10);
  for (const x of [-1.3, 0.3]) k.box([0.42, 0.36, 0.13], [x, 0.47, -0.25], fabric('#d9c9a8'), 0.06, [-0.25, 0.1, 0]);
  k.group.children.forEach((c) => (c.position.z -= 0.5));
  return k.group;
};

const chaise: Builder = (color) => {
  const k = new Kit();
  const f = fabric(color);
  k.legs(0.7, 1.6, 0.15, 0.02, wood(DARK), 0.08);
  k.box([0.7, 0.2, 1.6], [0, 0.15, 0], f, 0.06);
  k.box([0.68, 0.12, 1.2], [0, 0.35, 0.18], f, 0.06);
  k.box([0.68, 0.55, 0.3], [0, 0.3, -0.62], f, 0.12, [-0.5, 0, 0]);
  k.box([0.5, 0.12, 0.25], [0, 0.6, -0.45], fabric('#d9c9a8'), 0.06, [-0.6, 0, 0]);
  return k.group;
};

const ottoman: Builder = (color) => {
  const k = new Kit();
  k.legs(0.8, 0.6, 0.1, 0.02, wood(DARK), 0.06);
  k.box([0.8, 0.32, 0.6], [0, 0.1, 0], fabric(color), 0.07);
  for (const x of [-0.2, 0.2]) k.cyl(0.012, 0.012, 0.01, [x, 0.42, 0], fabric(color), 8);
  return k.group;
};

const pouf: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.24, 0], [0.27, 0.08], [0.27, 0.32], [0.24, 0.4], [0.001, 0.41]], [0, 0, 0], fabric(color));
  return k.group;
};

const wingback: Builder = (color) => {
  const k = new Kit();
  const f = fabric(color);
  k.legs(0.78, 0.8, 0.16, 0.02, wood(DARK), 0.06);
  k.box([0.78, 0.2, 0.8], [0, 0.16, 0], f, 0.04).box([0.62, 0.12, 0.62], [0, 0.36, 0.06], f, 0.05);
  k.box([0.78, 0.82, 0.16], [0, 0.36, -0.32], f, 0.06, [-0.08, 0, 0]);
  for (const s of [-1, 1]) {
    k.box([0.12, 0.3, 0.66], [s * 0.33, 0.36, 0.05], f, 0.05);
    k.box([0.1, 0.5, 0.3], [s * 0.36, 0.66, -0.2], f, 0.05, [0, s * 0.3, 0]);
  }
  return k.group;
};

const eggChair: Builder = (color) => {
  const k = new Kit();
  const m = metal('#2a2b2e', 0.4);
  k.cyl(0.42, 0.45, 0.04, [0, 0, -0.15], m, 32);
  // The stand rises behind the pod and arches over it.
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.04, -0.58), new THREE.Vector3(0, 2.75, -0.95), new THREE.Vector3(0, 1.95, 0.0));
  const arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.03, 8), m);
  arc.castShadow = true;
  k.add(arc);
  k.rod([0, 1.95, 0], [0, 1.75, 0], 0.01, m);
  // A woven pod, open at the front.
  const pod = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 16, Math.PI * 0.32, Math.PI * 1.36, 0, Math.PI * 0.82).scale(1, 1.3, 1).rotateY(Math.PI / 2).translate(0, 1.15, 0), Object.assign(matte('#c9a06a', 0.9).clone(), { side: THREE.DoubleSide }));
  pod.castShadow = true;
  k.add(pod);
  k.cyl(0.36, 0.36, 0.12, [0, 0.66, 0.02], fabric(color), 24);
  k.box([0.45, 0.3, 0.12], [0, 0.78, -0.26], fabric(color), 0.06, [-0.3, 0, 0]);
  return k.group;
};

const consoleTable: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  k.legs(1.2, 0.35, 0.76, 0.018, m, 0.04);
  k.box([1.2, 0.035, 0.35], [0, 0.76, 0], m, 0.008).box([1.1, 0.025, 0.3], [0, 0.18, 0], m, 0.006);
  k.lathe([[0.001, 0], [0.06, 0], [0.09, 0.12], [0.04, 0.28], [0.05, 0.32]], [-0.35, 0.795, 0], matte('#3f5a66', 0.3));
  k.box([0.25, 0.06, 0.18], [0.3, 0.795, 0], matte('#8c3f33', 0.7), 0.004).box([0.22, 0.04, 0.17], [0.3, 0.855, 0], matte('#d6c8a9', 0.7), 0.004);
  return k.group;
};

const displayCabinet: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  k.legs(1.0, 0.42, 0.12, 0.02, m, 0.05);
  for (const x of [-0.48, 0.48]) k.box([0.04, 1.7, 0.42], [x, 0.12, 0], m, 0.006);
  for (const y of [0.12, 1.78]) k.box([1.0, 0.04, 0.42], [0, y, 0], m, 0.006);
  k.box([0.92, 1.66, 0.02], [0, 0.14, -0.2], matte('#e9e4da', 0.6), 0);
  for (let i = 0; i < 3; i++) k.box([0.92, 0.015, 0.36], [0, 0.6 + i * 0.4, 0.02], glass(), 0);
  // Dishes and glasses on the shelves.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    if (i === 0) k.box([0.15, 0.3, 0.2], [-0.33 + j * 0.22, 0.18, 0.05], wood(color), 0.004);
    else if (i % 2) k.cyl(0.09, 0.09, 0.012, [-0.33 + j * 0.22, 0.2 + i * 0.4, -0.08], matte('#f4f1ea', 0.25), 24, [Math.PI / 2.4, 0, 0]);
    else k.lathe([[0.001, 0], [0.03, 0], [0.006, 0.01], [0.006, 0.1], [0.04, 0.14], [0.045, 0.2]], [-0.33 + j * 0.22, 0.215 + i * 0.4 - 0.4 + 0.4, 0.05], glass());
  }
  // Glazed doors: just their frames, so what is inside shows.
  for (const x of [-0.245, 0.245]) {
    for (const dx of [-0.225, 0.225]) k.box([0.03, 1.56, 0.02], [x + dx, 0.18, 0.214], m, 0.003);
    for (const y of [0.18, 1.71]) k.box([0.48, 0.03, 0.02], [x, y, 0.214], m, 0.003);
  }
  return k.group;
};

const bench: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  for (const x of [-0.6, 0.6]) k.box([0.05, 0.42, 0.34], [x, 0, 0], m, 0.008);
  k.box([1.4, 0.05, 0.36], [0, 0.42, 0], m, 0.01).box([1.15, 0.03, 0.3], [0, 0.15, 0], m, 0.006);
  return k.group;
};

const hutch: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.55);
  // A kitchen dresser: cupboards below, open plate rack above.
  k.box([1.4, 0.88, 0.5], [0, 0.02, 0], m, 0.01).box([1.46, 0.04, 0.54], [0, 0.9, 0.0], wood(OAK), 0.008);
  for (const x of [-0.35, 0.35]) k.box([0.66, 0.5, 0.02], [x, 0.08, 0.25], m, 0.006).cyl(0.016, 0.016, 0.03, [x + (x < 0 ? 0.28 : -0.28), 0.4, 0.27], BRASS(), 10, [Math.PI / 2, 0, 0]);
  for (const x of [-0.46, 0, 0.46]) k.box([0.44, 0.16, 0.02], [x, 0.66, 0.25], m, 0.006);
  // Open rack: sides and a boarded back.
  for (const x of [-0.68, 0.68]) k.box([0.04, 1.1, 0.3], [x, 0.94, -0.1], m, 0.006);
  k.box([1.32, 1.1, 0.02], [0, 0.94, -0.24], matte('#e9e4da', 0.7), 0);
  for (let i = 0; i < 2; i++) {
    const y = 1.2 + i * 0.36;
    k.box([1.32, 0.02, 0.26], [0, y, -0.08], m, 0.004);
    for (let j = 0; j < 6; j++) k.cyl(0.1, 0.1, 0.012, [-0.55 + j * 0.22, y + 0.12, -0.12], matte(['#f4f1ea', '#3f5a66', '#f4f1ea', '#b86a4c'][(i + j) % 4], 0.3), 24, [1.3, 0, 0]);
  }
  k.box([1.46, 0.06, 0.34], [0, 2.04, -0.1], m, 0.008);
  return k.group;
};

const barCart: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.3);
  for (const x of [-0.36, 0.36]) for (const z of [-0.2, 0.2]) k.rod([x, 0.06, z], [x, 0.85, z], 0.01, m);
  for (const y of [0.18, 0.62]) k.box([0.76, 0.012, 0.44], [0, y, 0], glass(), 0).box([0.76, 0.02, 0.02], [0, y, 0.21], m, 0).box([0.76, 0.02, 0.02], [0, y, -0.21], m, 0);
  k.rod([-0.36, 0.85, -0.2], [-0.36, 0.85, 0.2], 0.01, m);
  for (const z of [-0.2, 0.2]) k.cyl(0.06, 0.06, 0.02, [0.36, 0.06, z], matte('#202225'), 16, [0, 0, Math.PI / 2]);
  for (let i = 0; i < 4; i++) k.lathe([[0.001, 0], [0.04, 0], [0.04, 0.18], [0.015, 0.24], [0.012, 0.3]], [-0.25 + i * 0.12, 0.632, -0.05], matte(['#3f6b47', '#8c3f33', '#d9c9a8', '#2a2b2e'][i], 0.15));
  for (let i = 0; i < 3; i++) k.lathe([[0.001, 0], [0.03, 0], [0.006, 0.01], [0.006, 0.08], [0.035, 0.12], [0.04, 0.16]], [-0.15 + i * 0.12, 0.192, 0.05], glass());
  return k.group;
};

const pedestalTable: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  k.cyl(0.7, 0.7, 0.04, [0, 0.72, 0], m, 48);
  k.lathe([[0.001, 0], [0.32, 0], [0.32, 0.04], [0.12, 0.1], [0.08, 0.4], [0.1, 0.72]], [0, 0, 0], m);
  return k.group;
};

const kingBed = (canopy: boolean): Builder => (color) => {
  const k = new Kit();
  const w = 1.8;
  const frame = wood(canopy ? DARK : OAK);
  k.box([w + 0.2, 0.3, 2.2], [0, 0.04, 0], fabric(color), 0.04);
  k.box([w + 0.24, 1.15, 0.12], [0, 0.04, -1.08], fabric(color), 0.05);
  for (let i = 0; i < 5; i++) k.box([(w + 0.1) / 5 - 0.03, 0.85, 0.04], [-(w + 0.1) / 2 + (i + 0.5) * ((w + 0.1) / 5), 0.25, -1.0], fabric(color), 0.02);
  k.box([w, 0.22, 2.0], [0, 0.34, 0.04], fabric(WHITE), 0.07);
  k.box([w + 0.05, 0.1, 1.45], [0, 0.5, 0.3], fabric('#d8d0c2'), 0.048);
  k.box([w + 0.06, 0.035, 0.3], [0, 0.595, -0.32], fabric(WHITE), 0.016);
  for (const x of [-0.45, 0.45]) k.box([0.7, 0.18, 0.42], [x, 0.54, -0.76], fabric('#f7f5ef'), 0.08, [-0.25, 0, 0]);
  for (const x of [-0.45, 0.45]) k.box([0.55, 0.14, 0.14], [x, 0.6, -0.5], fabric('#b88d62'), 0.06, [-0.3, 0, 0]);
  k.box([w + 0.08, 0.025, 0.5], [0, 0.6, 0.72], fabric('#5f6e58'), 0.012);
  if (canopy) {
    for (const x of [-1, 1]) for (const z of [-1.08, 1.08]) k.box([0.07, 2.2, 0.07], [x * (w / 2 + 0.12), 0, z], frame, 0.01);
    for (const z of [-1.08, 1.08]) k.box([w + 0.31, 0.06, 0.06], [0, 2.2, z], frame, 0.008);
    for (const x of [-1, 1]) {
      k.box([0.06, 0.06, 2.22], [x * (w / 2 + 0.12), 2.2, 0], frame, 0.008);
      for (const z of [-1.0, 1.0]) k.box([0.12, 1.9, 0.18], [x * (w / 2 + 0.1), 0.3, z], fabric('#f4f1ea'), 0.04);
    }
  }
  return k.group;
};

const dressingTable: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  k.legs(1.1, 0.45, 0.74, 0.018, m, 0.04);
  k.box([1.1, 0.12, 0.45], [0, 0.66, 0], m, 0.01);
  for (const x of [-0.3, 0.3]) k.box([0.45, 0.08, 0.01], [x, 0.68, 0.225], m, 0.004).cyl(0.012, 0.012, 0.02, [x, 0.72, 0.235], BRASS(), 10, [Math.PI / 2, 0, 0]);
  k.box([0.62, 0.8, 0.03], [0, 0.78, -0.2], m, 0.02).box([0.56, 0.74, 0.01], [0, 0.81, -0.18], metal('#dfe6e8', 0.03), 0.02);
  k.lathe([[0.001, 0], [0.03, 0], [0.03, 0.08], [0.012, 0.1], [0.012, 0.12]], [0.35, 0.78, 0.05], matte('#d98c9a', 0.2));
  k.box([0.44, 0.04, 0.38], [0, 0.44, 0.55], fabric('#d8d0c2'), 0.015).legs(0.42, 0.36, 0.44, 0.015, m, 0.03);
  k.group.children.slice(-4).forEach((o) => (o.position.z += 0.55));
  return k.group;
};

const tallChest: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  k.legs(0.8, 0.48, 0.1, 0.02, m, 0.05);
  k.box([0.8, 1.2, 0.48], [0, 0.1, 0], m, 0.01);
  for (let i = 0; i < 6; i++) {
    k.box([0.74, 0.18, 0.012], [0, 0.13 + i * 0.195, 0.24], m, 0.004);
    for (const x of [-0.2, 0.2]) k.box([0.1, 0.018, 0.02], [x, 0.2 + i * 0.195, 0.25], BRASS(), 0.004);
  }
  return k.group;
};

const blanketBox: Builder = (color) => {
  const k = new Kit();
  k.box([1.2, 0.42, 0.45], [0, 0.04, 0], wood(color), 0.012).box([1.22, 0.05, 0.47], [0, 0.44, 0], wood(color), 0.012);
  for (const x of [-0.5, 0.5]) for (const z of [-0.18, 0.18]) k.cyl(0.03, 0.025, 0.04, [x, 0, z], wood(DARK), 10);
  k.box([1.1, 0.06, 0.4], [0, 0.49, 0], fabric('#d8d0c2'), 0.025);
  return k.group;
};

const clothesRail: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.35);
  for (const x of [-0.6, 0.6]) {
    k.rod([x, 0.06, 0], [x, 1.6, 0], 0.012, m).rod([x, 0.04, -0.22], [x, 0.04, 0.22], 0.012, m);
  }
  k.rod([-0.62, 1.6, 0], [0.62, 1.6, 0], 0.012, m);
  k.box([1.2, 0.02, 0.4], [0, 0.2, 0], wood(OAK), 0.004);
  const cols = ['#f4f1ea', '#3d4b63', '#8c3f33', '#d6c8a9', '#2a2b2e', '#5f6e58', '#b98d6a', '#e8c04a'];
  for (let i = 0; i < 8; i++) {
    const x = -0.45 + i * 0.13;
    k.box([0.03, 0.8 - (i % 3) * 0.12, 0.44], [x, 0.78 + (i % 3) * 0.12, 0], fabric(cols[i]), 0.015);
  }
  for (let i = 0; i < 3; i++) k.box([0.25, 0.1, 0.3], [-0.35 + i * 0.32, 0.22, 0], matte(['#2a2b2e', '#8c5a32', '#f4f1ea'][i], 0.6), 0.03);
  return k.group;
};

const floorMirror: Builder = (color) => {
  const k = new Kit();
  const m = wood(color);
  k.box([0.65, 1.75, 0.04], [0, 0.02, 0], m, 0.015, [-0.12, 0, 0]).box([0.57, 1.67, 0.01], [0, 0.06, 0.02], metal('#dfe6e8', 0.03), 0.01, [-0.12, 0, 0]);
  k.rod([0, 0.9, -0.1], [0, 0, -0.35], 0.012, m);
  return k.group;
};

export const homeBuilders = {
  cornerSofa, chaise, ottoman, pouf, wingback, eggChair, consoleTable, displayCabinet, bench, hutch, barCart, pedestalTable,
  kingBed: kingBed(false), canopyBed: kingBed(true), dressingTable, tallChest, blanketBox, clothesRail, floorMirror,
};
