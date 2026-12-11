/** Furniture and toys for children's rooms, from babies to teenagers, and play equipment outside. */
import * as THREE from 'three';
import { fabric, glow, Kit, matte, metal, painted, type V3, wood } from '../kit';
import type { Builder } from '../kit';

const WHITE = '#f4f3ef';
const BRIGHT = ['#e85a4f', '#f2b134', '#4fa3d9', '#5bb86a', '#9b6ad6', '#f08aa8'];
const toy = (i: number) => matte(BRIGHT[i % BRIGHT.length], 0.5);

/** Vertical slats between two rails. */
function slats(k: Kit, from: V3, to: V3, h: number, gap: number, m: THREE.Material) {
  const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    k.box([0.022, h, 0.022], [from[0] + (to[0] - from[0]) * t, from[1], from[2] + (to[2] - from[2]) * t], m, 0.004);
  }
}

const mattress = (k: Kit, w: number, d: number, y: number, sheet = WHITE, cover?: string) => {
  k.box([w, 0.12, d], [0, y, 0], fabric(sheet), 0.04);
  if (cover) k.box([w + 0.02, 0.05, d * 0.6], [0, y + 0.1, d * 0.2], fabric(cover), 0.025);
  k.box([w * 0.6, 0.1, 0.28], [0, y + 0.12, -d / 2 + 0.2], fabric('#fbfaf6'), 0.045);
};

const crib: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.6);
  for (const x of [-0.33, 0.33]) for (const z of [-0.63, 0.63]) k.box([0.045, 1.0, 0.045], [x, 0, z], m, 0.008);
  for (const y of [0.25, 0.95]) {
    for (const x of [-0.33, 0.33]) k.box([0.04, 0.04, 1.24], [x, y, 0], m, 0.006);
    for (const z of [-0.63, 0.63]) k.box([0.64, 0.04, 0.04], [0, y, z], m, 0.006);
  }
  for (const x of [-0.33, 0.33]) slats(k, [x, 0.29, -0.58], [x, 0.29, 0.58], 0.66, 0.08, m);
  for (const z of [-0.63, 0.63]) slats(k, [-0.28, 0.29, z], [0.28, 0.29, z], 0.66, 0.08, m);
  k.box([0.62, 0.1, 1.2], [0, 0.29, 0], fabric(WHITE), 0.03);
  k.box([0.5, 0.03, 0.5], [0, 0.39, 0.25], fabric('#cfe0ea'), 0.012);
  k.ball(0.07, [0.15, 0.45, -0.35], fabric('#c9a27a'), [1, 1.1, 0.9]).ball(0.045, [0.15, 0.55, -0.35], fabric('#c9a27a'));
  return k.group;
};

const changingTable: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  k.box([1.0, 0.85, 0.5], [0, 0, 0], m, 0.006);
  for (let i = 0; i < 3; i++) k.box([0.94, 0.25, 0.02], [0, 0.04 + i * 0.27, 0.25], matte(WHITE, 0.5), 0.004).box([0.12, 0.02, 0.02], [0, 0.22 + i * 0.27, 0.27], metal('#c8cbce', 0.3), 0.004);
  k.box([0.75, 0.08, 0.5], [-0.1, 0.85, 0], fabric('#e8d9c8'), 0.035);
  for (const x of [-0.49, 0.29]) k.box([0.02, 0.1, 0.5], [x, 0.85, 0], m, 0.004);
  k.box([0.2, 0.08, 0.18], [0.38, 0.85, 0], fabric('#cfe0ea'), 0.02);
  return k.group;
};

const rockingChair: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.55);
  for (const x of [-0.3, 0.3]) {
    const curve = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.02, 8, 24, 0.85).rotateZ(-Math.PI / 2 - 0.425).rotateY(Math.PI / 2).translate(x, 1.12, 0), m);
    curve.castShadow = true;
    k.add(curve);
    k.box([0.035, 0.4, 0.035], [x, 0.03, 0.25], m).box([0.035, 1.0, 0.035], [x, 0.03, -0.25], m, 0.004, [-0.15, 0, 0]);
  }
  k.box([0.64, 0.05, 0.58], [0, 0.42, 0], m, 0.008);
  k.box([0.58, 0.08, 0.52], [0, 0.47, 0.02], fabric('#d8cfc0'), 0.03);
  k.box([0.6, 0.55, 0.06], [0, 0.55, -0.3], m, 0.008, [-0.15, 0, 0]);
  k.box([0.52, 0.45, 0.07], [0, 0.6, -0.25], fabric('#d8cfc0'), 0.03, [-0.15, 0, 0]);
  return k.group;
};

const toddlerBed: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.5);
  k.box([0.8, 0.2, 1.5], [0, 0.06, 0], m, 0.02);
  k.box([0.84, 0.55, 0.06], [0, 0.06, -0.75], m, 0.03).box([0.84, 0.4, 0.06], [0, 0.06, 0.75], m, 0.03);
  k.box([0.05, 0.18, 0.7], [0.4, 0.26, -0.3], m, 0.02);
  mattress(k, 0.7, 1.4, 0.24, WHITE, '#f2b134');
  // Wheels, so it doubles as a car.
  for (const x of [-0.42, 0.42]) for (const z of [-0.5, 0.5]) k.cyl(0.11, 0.11, 0.05, [x, 0.11, z], matte('#26272a', 0.7), 24, [0, 0, Math.PI / 2]);
  return k.group;
};

/** Bed frame posts and rails at one level. */
function frame(k: Kit, w: number, d: number, y: number, m: THREE.Material, rail = true) {
  k.box([w, 0.06, d], [0, y, 0], m, 0.006);
  if (rail) {
    k.box([0.04, 0.04, d * 0.7], [w / 2 - 0.02, y + 0.3, -d * 0.12], m, 0.006);
    slats(k, [w / 2 - 0.02, y + 0.06, -d * 0.45], [w / 2 - 0.02, y + 0.06, d * 0.2], 0.24, 0.3, m);
  }
}

const bunkBed: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.55);
  for (const x of [-0.5, 0.5]) for (const z of [-1.03, 1.03]) k.box([0.06, 1.75, 0.06], [x, 0, z], m, 0.008);
  frame(k, 1.0, 2.06, 0.15, m, false);
  mattress(k, 0.92, 1.98, 0.21, WHITE, '#4fa3d9');
  frame(k, 1.0, 2.06, 1.05, m);
  mattress(k, 0.92, 1.98, 1.11, WHITE, '#e85a4f');
  for (const z of [-1.03, 1.03]) k.box([1.0, 0.3, 0.03], [0, 1.4, z], m, 0.006);
  for (const z of [0.55, 0.95]) k.box([0.03, 1.6, 0.03], [0.52, 0, z], m, 0.004);
  for (let i = 1; i < 6; i++) k.box([0.03, 0.03, 0.4], [0.52, i * 0.27, 0.75], m, 0.004);
  return k.group;
};

const loftBed: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.45);
  for (const x of [-0.5, 0.5]) for (const z of [-1.03, 1.03]) k.box([0.05, 1.95, 0.05], [x, 0, z], m, 0.008);
  frame(k, 1.0, 2.06, 1.3, m);
  mattress(k, 0.92, 1.98, 1.36, WHITE, '#9b6ad6');
  for (const z of [-1.03, 1.03]) k.box([1.0, 0.3, 0.03], [0, 1.6, z], m, 0.006);
  // Desk and chair underneath.
  k.box([0.9, 0.03, 1.3], [-0.03, 0.72, -0.3], wood('#d4bd98', 0.45), 0.004);
  k.box([0.03, 0.72, 0.55], [-0.46, 0, -0.3], m);
  k.box([0.3, 0.2, 0.22], [-0.25, 0.75, -0.5], matte('#26272a', 0.4), 0.004);
  k.box([0.45, 0.04, 0.45], [0.05, 0.45, 0.55], fabric('#4fa3d9'), 0.015).box([0.05, 0.45, 0.05], [0.05, 0, 0.55], m);
  k.box([0.04, 1.5, 0.4], [0.52, 0, 0.85], m);
  return k.group;
};

const kidsTable: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.4, 0.4, 0.03, [0, 0.48, 0], matte(WHITE, 0.4), 40);
  k.legs(0.5, 0.5, 0.48, 0.022, wood('#d4bd98'), 0.05);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const c = new Kit();
    c.legs(0.28, 0.28, 0.28, 0.014, wood('#d4bd98'), 0.03);
    c.box([0.3, 0.025, 0.3], [0, 0.28, 0], i % 2 ? matte(color, 0.4) : toy(i + 1), 0.008);
    c.box([0.28, 0.2, 0.025], [0, 0.32, -0.14], i % 2 ? matte(color, 0.4) : toy(i + 1), 0.008);
    c.group.position.set(Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55);
    c.group.rotation.y = a + Math.PI;
    k.add(c.group);
  }
  return k.group;
};

const toyBox: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.5);
  k.box([0.8, 0.42, 0.45], [0, 0, 0.025], m, 0.02);
  // The lid stands open, just past upright, on a hinge along the back top edge.
  const lid = new Kit();
  lid.box([0.82, 0.035, 0.46], [0, 0, 0.23], m, 0.015);
  lid.group.position.set(0, 0.42, -0.2);
  lid.group.rotation.x = -1.68;
  k.add(lid.group);
  k.ball(0.09, [-0.2, 0.45, 0.02], toy(0)).ball(0.07, [0.22, 0.44, -0.05], fabric('#c9a27a'), [1, 1.2, 1]);
  k.box([0.14, 0.14, 0.14], [0.02, 0.38, 0.08], toy(2), 0.01, [0.3, 0.5, 0]);
  k.box([0.06, 0.25, 0.06], [0.3, 0.35, 0.1], toy(3), 0.01, [0, 0, 0.5]);
  return k.group;
};

const toyShelf: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.55);
  k.box([1.0, 0.8, 0.32], [0, 0, 0], m, 0.006);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    k.box([0.3, 0.34, 0.02], [-0.33 + c * 0.33, 0.04 + r * 0.38, 0.155], matte('#2a2520', 0.9), 0);
    k.box([0.28, 0.24, 0.28], [-0.33 + c * 0.33, 0.04 + r * 0.38, 0.03], fabric(BRIGHT[(r * 3 + c) % BRIGHT.length]), 0.02);
  }
  k.ball(0.08, [-0.3, 0.88, 0], toy(1)).box([0.2, 0.12, 0.12], [0.25, 0.8, 0], toy(4), 0.02);
  return k.group;
};

const playKitchen: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.45);
  k.box([0.8, 0.5, 0.35], [0, 0, 0], m, 0.015);
  k.box([0.8, 0.45, 0.06], [0, 0.5, -0.145], m, 0.015);
  k.box([0.82, 0.03, 0.37], [0, 0.5, 0], matte(WHITE, 0.3), 0.006);
  for (const x of [-0.18, 0.02]) k.cyl(0.06, 0.06, 0.005, [x, 0.53, 0.03], matte('#26272a', 0.4), 24);
  k.cyl(0.09, 0.07, 0.04, [0.26, 0.5, 0.03], metal('#c8cbce', 0.3), 24);
  k.box([0.3, 0.3, 0.02], [-0.18, 0.1, 0.175], matte('#1b1c1f', 0.1, 0.3), 0.01);
  k.cyl(0.05, 0.05, 0.06, [-0.18, 0.53, 0.03], metal('#c8cbce', 0.3), 20).rod([-0.12, 0.58, 0.03], [-0.04, 0.6, 0.03], 0.008, toy(0));
  k.box([0.6, 0.02, 0.1], [0, 0.82, -0.08], wood('#d4bd98'), 0.004);
  return k.group;
};

const dollhouse: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.6);
  k.box([0.7, 0.02, 0.35], [0, 0, 0], wood('#d4bd98'), 0.004);
  k.box([0.7, 0.5, 0.02], [0, 0, -0.165], m, 0.004);
  for (const x of [-0.34, 0, 0.34]) k.box([0.02, 0.5, 0.35], [x, 0, 0], m, 0.004);
  k.box([0.7, 0.02, 0.35], [0, 0.25, 0], m, 0.004);
  for (const s of [-1, 1]) k.box([0.42, 0.02, 0.38], [s * 0.18, 0.62, 0], matte('#e85a4f', 0.6), 0.004, [0, 0, s * -0.65]);
  k.box([0.12, 0.08, 0.08], [-0.17, 0.02, 0], toy(4), 0.01).box([0.1, 0.06, 0.06], [0.17, 0.27, 0.02], toy(5), 0.01);
  return k.group;
};

const rockingHorse: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.55);
  for (const z of [-0.12, 0.12]) {
    const rocker = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.018, 8, 24, 1.0).rotateZ(-Math.PI / 2 - 0.5).translate(0, 0.92, z), m);
    rocker.castShadow = true;
    k.add(rocker);
  }
  for (const x of [-0.25, 0.25]) for (const z of [-0.1, 0.1]) k.rod([x, 0.05, z * 1.2], [x * 0.7, 0.42, z * 0.6], 0.02, m);
  k.ball(0.18, [0, 0.47, 0], m, [1.6, 0.8, 0.7]);
  k.rod([0.22, 0.5, 0], [0.3, 0.72, 0], 0.05, m).ball(0.07, [0.36, 0.74, 0], m, [1.4, 0.9, 0.8]);
  k.box([0.04, 0.18, 0.03], [0.24, 0.6, 0], matte('#3a2a1a', 0.9), 0.01, [0, 0, -0.6]);
  k.box([0.22, 0.04, 0.24], [-0.05, 0.6, 0], fabric('#e85a4f'), 0.015);
  return k.group;
};

const teddy: Builder = (color) => {
  const k = new Kit();
  const f = fabric(color);
  k.ball(0.1, [0, 0.11, 0], f, [1, 1.15, 0.9]).ball(0.075, [0, 0.27, 0.01], f);
  for (const s of [-1, 1]) {
    k.ball(0.028, [s * 0.05, 0.33, 0], f).ball(0.04, [s * 0.09, 0.15, 0.03], f, [1, 1.4, 1]).ball(0.045, [s * 0.06, 0.03, 0.07], f, [1, 0.8, 1.4]);
    k.ball(0.009, [s * 0.025, 0.29, 0.07], matte('#1b1c1f', 0.3));
  }
  k.ball(0.03, [0, 0.255, 0.07], fabric('#e8d9c8'), [1.2, 0.9, 0.8]);
  return k.group;
};

const blocks: Builder = () => {
  const k = new Kit();
  const at: [number, number, number, number][] = [[-0.15, 0, 0, 0.1], [-0.04, 0, 0.02, 0.3], [0.08, 0, -0.03, 0], [-0.1, 0.08, 0.01, 0.2], [0.02, 0.08, 0, 0.5], [-0.04, 0.16, 0.01, 0.1], [0.17, 0, 0.12, 0.7], [-0.2, 0, -0.14, 0.4]];
  at.forEach(([x, y, z, r], i) => k.box([0.08, 0.08, 0.08], [x, y, z], toy(i), 0.008, [0, r, 0]));
  k.cyl(0.04, 0.04, 0.08, [0.15, 0, -0.12], toy(5), 16).cyl(0.001, 0.05, 0.08, [0.15, 0.08, -0.12], toy(1), 16);
  return k.group;
};

const trainSet: Builder = (color) => {
  const k = new Kit();
  const track = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 4, 48).rotateX(Math.PI / 2).scale(1.3, 1, 0.8).translate(0, 0.01, 0), wood('#d4bd98'));
  track.receiveShadow = true;
  k.add(track);
  const car = (x: number, z: number, a: number, c: THREE.Material, loco = false) => {
    const g = new Kit();
    g.box([0.14, 0.06, 0.07], [0, 0.03, 0], c, 0.01);
    if (loco) g.box([0.06, 0.07, 0.07], [-0.04, 0.09, 0], c, 0.01).cyl(0.015, 0.015, 0.05, [0.04, 0.09, 0], matte('#26272a'), 12);
    for (const dx of [-0.045, 0.045]) for (const dz of [-0.04, 0.04]) g.cyl(0.02, 0.02, 0.01, [dx, 0.03, dz], matte('#26272a'), 12, [Math.PI / 2, 0, 0]);
    g.group.position.set(x, 0, z);
    g.group.rotation.y = a;
    k.add(g.group);
  };
  for (let i = 0; i < 4; i++) {
    const t = -0.3 - i * 0.24;
    car(Math.cos(t) * 0.65, Math.sin(t) * 0.4, -t - Math.PI / 2, i === 0 ? matte(color, 0.5) : toy(i + 1), i === 0);
  }
  return k.group;
};

const playTent: Builder = (color) => {
  const k = new Kit();
  const poles = 5;
  for (let i = 0; i < poles; i++) {
    const a = (i / poles) * Math.PI * 2;
    k.rod([Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], [Math.cos(a) * -0.08, 1.6, Math.sin(a) * -0.08], 0.012, wood('#d4bd98'));
  }
  const cloth = Object.assign(fabric(color).clone(), { side: THREE.DoubleSide });
  const cover = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.35, poles, 1, true, Math.PI / poles, Math.PI * 2 - (Math.PI * 2) / poles).translate(0, 0.675, 0), cloth);
  cover.castShadow = true;
  k.add(cover);
  k.cyl(0.55, 0.55, 0.02, [0, 0, 0], fabric('#f4f1ea'), 32).box([0.3, 0.12, 0.2], [0, 0.02, 0], fabric('#e85a4f'), 0.04);
  return k.group;
};

const ballPit: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.6, 0], [0.6, 0.35], [0.52, 0.38], [0.48, 0.35], [0.48, 0.06], [0.001, 0.06]], [0, 0, 0], fabric(color));
  let s = 3;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.42;
    k.ball(0.04, [Math.cos(a) * d, 0.1 + r() * 0.2, Math.sin(a) * d], toy(i));
  }
  return k.group;
};

const kidsEasel: Builder = (color) => {
  const k = new Kit();
  const m = wood('#d4bd98', 0.6);
  for (const s of [-1, 1]) k.rod([s * 0.25, 0, 0.2], [s * 0.18, 1.1, 0], 0.016, m).rod([s * 0.25, 0, -0.2], [s * 0.18, 1.1, 0], 0.016, m);
  k.box([0.5, 0.6, 0.02], [0, 0.45, 0.1], matte(WHITE, 0.6), 0.006, [-0.18, 0, 0]);
  k.box([0.3, 0.25, 0.002], [0, 0.58, 0.115], matte(color, 0.8), 0, [-0.18, 0, 0]);
  k.box([0.5, 0.06, 0.08], [0, 0.4, 0.17], m, 0.006);
  for (let i = 0; i < 4; i++) k.cyl(0.015, 0.015, 0.06, [-0.15 + i * 0.1, 0.46, 0.17], toy(i), 10);
  return k.group;
};

const beanbag: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.38, 0.02], [0.42, 0.18], [0.36, 0.45], [0.2, 0.62], [0.001, 0.66]], [0, 0, 0], fabric(color), [1, 1, 1]);
  k.ball(0.22, [0, 0.55, 0.12], fabric(color), [1.4, 0.5, 1.1]);
  return k.group;
};

const globe: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.08, 0.1, 0.03, [0, 0, 0], wood('#4a3526'), 24).rod([0, 0.03, 0], [0, 0.1, 0], 0.012, metal('#c9a25e', 0.35));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.006, 8, 48, Math.PI).rotateZ(Math.PI / 2 + 0.4).translate(0, 0.27, 0), metal('#c9a25e', 0.35));
  k.add(ring);
  k.ball(0.15, [0, 0.27, 0], matte(color, 0.45));
  for (const [x, y, z, sx] of [[0.06, 0.32, 0.12, 1], [-0.1, 0.25, 0.1, 0.8], [0.12, 0.2, -0.06, 0.9]]) k.ball(0.06, [x, y, z], matte('#6f9a52', 0.6), [sx, 1.2, 0.5]);
  return k.group;
};

const playMat: Builder = (color) => {
  const k = new Kit();
  for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) k.box([0.4, 0.015, 0.4], [-0.6 + x * 0.4, 0, -0.4 + z * 0.4], matte((x + z) % 2 ? color : BRIGHT[(x * 3 + z) % BRIGHT.length], 0.8), 0.002);
  return k.group;
};

const studyDesk: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  k.box([1.2, 0.03, 0.6], [0, 0.72, 0], m, 0.005);
  for (const x of [-0.58, 0.58]) k.box([0.04, 0.72, 0.6], [x, 0, 0], m, 0.004);
  k.box([1.2, 0.6, 0.02], [0, 0.75, -0.29], m, 0.004).box([1.2, 0.02, 0.22], [0, 1.1, -0.19], m, 0.004).box([1.2, 0.02, 0.22], [0, 1.33, -0.19], m, 0.004);
  k.box([0.3, 0.2, 0.02], [-0.3, 0.76, -0.27], matte('#26272a', 0.3), 0.004);
  k.box([0.32, 0.012, 0.22], [0.25, 0.75, 0.05], metal('#b9bdc1', 0.35), 0.004);
  for (let i = 0; i < 8; i++) k.box([0.03, 0.18, 0.15], [-0.5 + i * 0.035, 1.12, -0.2], toy(i), 0.003);
  k.ball(0.05, [0.45, 1.17, -0.2], toy(2));
  return k.group;
};

const indoorSlide: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.4);
  k.box([0.55, 0.06, 0.4], [0, 0.8, -0.55], matte(WHITE, 0.5), 0.015);
  for (const x of [-0.25, 0.25]) k.box([0.04, 0.86, 0.04], [x, 0, -0.73], matte(WHITE, 0.5), 0.01).rod([x, 0, -0.35], [x, 0.86, -0.35], 0.02, matte(WHITE, 0.5));
  for (let i = 1; i < 4; i++) k.box([0.5, 0.03, 0.12], [0, i * 0.2, -0.75], toy(i), 0.008);
  // The chute runs from the platform edge (z -0.35, y 0.86) down to the floor at z 0.78.
  const run = Math.hypot(1.13, 0.86);
  const tilt = Math.atan2(0.86, 1.13);
  k.box([0.45, 0.04, run], [0, 0.41, 0.215], m, 0.015, [tilt, 0, 0]);
  for (const x of [-0.24, 0.24]) k.box([0.03, 0.12, run], [x, 0.45, 0.215], m, 0.01, [tilt, 0, 0]);
  return k.group;
};

const nightLight: Builder = (color) => {
  const k = new Kit();
  for (const [x, y, r] of [[-0.1, 0.08, 0.09], [0.05, 0.11, 0.11], [0.17, 0.07, 0.08]]) k.cyl(r, r, 0.06, [x, y, -0.02], glow(color, 1.4), 28, [Math.PI / 2, 0, 0]);
  return k.group;
};

const mobile: Builder = (color) => {
  const k = new Kit();
  k.rod([0, 0.45, 0], [0, 0.6, 0], 0.004, matte(WHITE));
  k.rod([-0.25, 0.45, 0], [0.25, 0.45, 0], 0.005, wood('#d4bd98')).rod([0, 0.45, -0.25], [0, 0.45, 0.25], 0.005, wood('#d4bd98'));
  for (const [x, z, i] of [[-0.24, 0, 0], [0.24, 0, 1], [0, -0.24, 2], [0, 0.24, 3]]) {
    k.rod([x, 0.45, z], [x, 0.22, z], 0.002, matte(WHITE));
    if (i % 2) k.ball(0.05, [x, 0.17, z], i === 1 ? matte(color, 0.6) : toy(i));
    else k.box([0.08, 0.08, 0.02], [x, 0.14, z], toy(i), 0.01, [0, 0, 0.785]);
  }
  return k.group;
};

// ---- Outdoor play --------------------------------------------------------------

const swingSet: Builder = (color) => {
  const k = new Kit();
  const m = wood('#a87f55', 0.8);
  for (const x of [-1.25, 1.25]) for (const z of [-0.6, 0.6]) k.rod([x, 0, z], [x * 0.98, 2.0, 0], 0.05, m);
  k.rod([-1.3, 2.0, 0], [1.3, 2.0, 0], 0.06, m);
  for (const x of [-0.5, 0.5]) {
    for (const s of [-0.2, 0.2]) k.rod([x + s, 2.0, 0], [x + s, 0.45, 0], 0.006, metal('#8d9296', 0.4));
    k.box([0.45, 0.04, 0.18], [x, 0.43, 0], matte(color, 0.5), 0.01);
  }
  return k.group;
};

const trampoline: Builder = (color) => {
  const k = new Kit();
  const ring = (y: number, r: number, t: number, m: THREE.Material) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 48).rotateX(Math.PI / 2).translate(0, y, 0), m);
    o.castShadow = true;
    k.add(o);
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.rod([Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15], [Math.cos(a) * 1.15, 1.9, Math.sin(a) * 1.15], 0.022, matte(color, 0.5));
  }
  ring(0.75, 1.15, 0.1, matte(color, 0.6));
  k.cyl(1.05, 1.05, 0.01, [0, 0.74, 0], matte('#1b1c1f', 0.8), 48);
  ring(1.9, 1.15, 0.02, matte(color, 0.5));
  const net = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.1, 48, 1, true).translate(0, 1.35, 0), new THREE.MeshStandardMaterial({ color: '#202225', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  k.add(net);
  return k.group;
};

const sandbox: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.85);
  for (const s of [-1, 1]) k.box([1.6, 0.25, 0.08], [0, 0, s * 0.76], m, 0.006).box([0.08, 0.25, 1.6], [s * 0.76, 0, 0], m, 0.006);
  k.box([1.45, 0.02, 1.45], [0, 0.18, 0], matte('#e3cf9b', 1), 0.0);
  k.cyl(0.08, 0.06, 0.1, [0.3, 0.2, 0.2], toy(0), 16).box([0.06, 0.02, 0.2], [-0.3, 0.2, -0.2], toy(2), 0.004, [0, 0.6, 0]);
  k.ball(0.16, [-0.2, 0.15, 0.25], matte('#e3cf9b', 1), [1.4, 0.6, 1.2]);
  return k.group;
};

const playhouse: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.75);
  k.box([1.6, 0.08, 1.4], [0, 0, 0], wood('#a87f55', 0.8), 0.006);
  const h = 1.3;
  k.box([1.5, h, 0.04], [0, 0.08, -0.65], m).box([0.04, h, 1.3], [-0.73, 0.08, 0], m).box([0.04, h, 1.3], [0.73, 0.08, 0], m);
  for (const x of [-0.5, 0.5]) k.box([0.5, h, 0.04], [x, 0.08, 0.65], m);
  k.box([0.5, 0.25, 0.04], [0, 0.08 + h - 0.25, 0.65], m);
  k.box([0.3, 0.3, 0.05], [-0.5, 0.65, 0.65], matte('#26272a', 0.2), 0.0);
  for (const s of [-1, 1]) k.box([1.0, 0.04, 1.6], [s * 0.4, 0.08 + h + 0.25, 0], matte('#c0492f', 0.7), 0.006, [0, 0, s * -0.65]);
  k.box([0.04, 0.5, 1.3], [0, 0.08 + h, -0.65], m);
  return k.group;
};

export const kidsBuilders = {
  crib, changingTable, rockingChair, toddlerBed, bunkBed, loftBed, kidsTable, toyBox, toyShelf, playKitchen, dollhouse, rockingHorse, teddy, blocks, trainSet,
  playTent, ballPit, kidsEasel, beanbag, globe, playMat, studyDesk, indoorSlide, nightLight, mobile, swingSet, trampoline, sandbox, playhouse,
};
