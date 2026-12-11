/** More kitchen, bathroom, laundry, office and lighting pieces. */
import * as THREE from 'three';
import { ceramic, fabric, glass, glow, Kit, matte, metal, painted, wood } from '../kit';
import { addScreen, screenMaterial } from '../screens';
import type { Builder } from '../kit';

const STEEL = () => metal('#c8cbce', 0.25);
const BLACK = '#202225';
const CHROME = () => metal('#d4d7da', 0.15);

/** A front panel of a kitchen unit with a bar handle. */
const front = (k: Kit, w: number, h: number, x: number, y: number, z: number, m: THREE.Material, handleTop = true) => {
  k.box([w - 0.006, h - 0.006, 0.02], [x, y, z], m, 0.004);
  k.box([Math.min(0.3, w * 0.6), 0.014, 0.025], [x, handleTop ? y + h - 0.06 : y + h / 2, z + 0.02], STEEL(), 0.005);
};

const dishwasher: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.5);
  k.box([0.6, 0.1, 0.56], [0, 0, -0.02], matte('#2a2b2e', 0.8), 0).box([0.6, 0.76, 0.58], [0, 0.1, -0.02], m, 0.004);
  front(k, 0.6, 0.76, 0, 0.1, 0.28, m);
  k.box([0.62, 0.04, 0.64], [0, 0.86, 0], matte('#d9d4c8', 0.3), 0.004);
  k.box([0.06, 0.01, 0.002], [0.2, 0.82, 0.301], glow('#7ac8ff', 0.8), 0);
  return k.group;
};

const doubleRange: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.35, 0.2);
  k.box([1.0, 0.9, 0.62], [0, 0, 0], m, 0.01);
  for (const [x, w] of [[-0.25, 0.46], [0.25, 0.46]] as const) {
    k.box([w, 0.5, 0.02], [x, 0.12, 0.31], m, 0.01).box([w - 0.1, 0.3, 0.005], [x, 0.2, 0.322], glass(), 0.01);
    k.rod([x - w / 2 + 0.05, 0.66, 0.35], [x + w / 2 - 0.05, 0.66, 0.35], 0.01, STEEL());
  }
  for (let i = 0; i < 6; i++) k.cyl(0.02, 0.02, 0.03, [-0.4 + i * 0.16, 0.78, 0.32], STEEL(), 16, [Math.PI / 2, 0, 0]);
  k.box([1.0, 0.03, 0.6], [0, 0.9, 0], matte('#1a1b1d', 0.3), 0.004);
  for (const x of [-0.33, 0, 0.33]) for (const z of [-0.14, 0.14]) {
    k.cyl(0.07, 0.08, 0.02, [x, 0.93, z], matte('#2a2b2e', 0.5), 20);
    k.box([0.2, 0.01, 0.012], [x, 0.95, z], matte('#111', 0.5), 0).box([0.012, 0.01, 0.2], [x, 0.95, z], matte('#111', 0.5), 0);
  }
  k.box([1.0, 0.1, 0.06], [0, 0.93, -0.28], m, 0.01);
  return k.group;
};

const hood: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.3);
  k.lathe([[0.001, 0.0], [0.45, 0.0], [0.45, 0.05], [0.14, 0.32], [0.14, 0.32]], [0, 0, 0], m, [1, 1, 0.6]);
  k.box([0.26, 0.6, 0.2], [0, 0.3, -0.07], m, 0.006);
  k.box([0.6, 0.004, 0.3], [0, -0.002, 0], matte('#2a2b2e', 0.6), 0);
  return k.group;
};

const pantry: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.5);
  k.box([0.6, 2.2, 0.6], [0, 0, 0], m, 0.006);
  front(k, 0.6, 1.4, 0, 0.1, 0.3, m, false);
  front(k, 0.6, 0.68, 0, 1.51, 0.3, m, false);
  k.box([0.6, 0.1, 0.58], [0, 0, -0.01], matte('#2a2b2e', 0.8), 0);
  return k.group;
};

const americanFridge: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.35);
  k.box([0.92, 1.78, 0.72], [0, 0, 0], m, 0.02);
  for (const s of [-1, 1]) {
    k.box([0.455, 1.76, 0.02], [s * 0.229, 0.01, 0.36], m, 0.01);
    k.box([0.025, 0.9, 0.04], [s * 0.025, 0.6, 0.4], STEEL(), 0.01);
  }
  k.box([0.2, 0.3, 0.012], [-0.23, 1.05, 0.372], matte('#1a1b1d', 0.4), 0.01).box([0.06, 0.03, 0.004], [-0.23, 1.28, 0.379], glow('#7ac8ff', 0.6), 0);
  return k.group;
};

const microwave: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.4, 0.3);
  k.box([0.5, 0.3, 0.38], [0, 0, 0], m, 0.015);
  k.box([0.34, 0.24, 0.005], [-0.06, 0.03, 0.19], matte('#141516', 0.15), 0.008);
  k.box([0.1, 0.24, 0.005], [0.19, 0.03, 0.19], matte('#2a2b2e', 0.4), 0.004).box([0.06, 0.02, 0.002], [0.19, 0.22, 0.193], glow('#6dff9a', 1), 0);
  return k.group;
};

const coffeeMachine: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.35, 0.4);
  k.box([0.3, 0.38, 0.36], [0, 0, 0], m, 0.02);
  k.box([0.3, 0.03, 0.36], [0, 0, 0.0], STEEL(), 0.006).box([0.1, 0.04, 0.08], [-0.05, 0.25, 0.2], STEEL(), 0.01);
  k.cyl(0.04, 0.035, 0.07, [-0.05, 0.03, 0.12], ceramic('#f4f1ea'), 16);
  k.cyl(0.03, 0.03, 0.12, [0.1, 0.25, 0.17], STEEL(), 16, [Math.PI / 2, 0, 0]).rod([0.1, 0.28, 0.24], [0.1, 0.36, 0.3], 0.01, matte(BLACK));
  k.cyl(0.035, 0.035, 0.01, [0.1, 0.32, 0.181], STEEL(), 16, [Math.PI / 2, 0, 0]);
  return k.group;
};

const rollTopBath: Builder = (color) => {
  const k = new Kit();
  const c = ceramic(color);
  const shape = new THREE.Shape().absellipse(0, 0, 0.85, 0.37, 0, Math.PI * 2, false);
  const hole = new THREE.Path().absellipse(0, 0, 0.77, 0.3, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const rim = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(0, 0.62, 0);
  k.add(Object.assign(new THREE.Mesh(rim, c), { castShadow: true }));
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.85, 0.5, 0.37).translate(0, 0.66, 0), Object.assign(c.clone(), { side: THREE.DoubleSide }));
  body.castShadow = true;
  k.add(body);
  for (const x of [-0.6, 0.6]) for (const z of [-0.2, 0.2]) k.lathe([[0.001, 0], [0.05, 0], [0.03, 0.08], [0.04, 0.2]], [x, 0, z], metal('#c9a25e', 0.3));
  k.rod([-0.85, 0.66, 0], [-0.85, 0.85, 0], 0.012, metal('#c9a25e', 0.3)).rod([-0.85, 0.85, 0], [-0.7, 0.85, 0], 0.012, metal('#c9a25e', 0.3));
  return k.group;
};

const doubleVanity: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.45);
  k.box([1.5, 0.6, 0.5], [0, 0.25, 0], m, 0.008);
  for (const x of [-0.56, -0.19, 0.19, 0.56]) front(k, 0.36, 0.56, x, 0.27, 0.25, m);
  k.box([1.52, 0.04, 0.52], [0, 0.85, 0], matte('#e9e4da', 0.2), 0.006);
  for (const x of [-0.4, 0.4]) {
    k.lathe([[0.001, 0], [0.12, 0], [0.19, 0.12], [0.2, 0.14]], [x, 0.89, 0.02], ceramic('#f4f3ef'));
    k.rod([x, 0.89, -0.17], [x, 1.1, -0.17], 0.012, CHROME()).rod([x, 1.1, -0.17], [x, 1.1, -0.05], 0.01, CHROME());
  }
  for (const x of [-0.4, 0.4]) for (const s of [-1, 1]) k.cyl(0.03, 0.03, 0.03, [x, 0, s * 0.18], matte(BLACK), 12);
  return k.group;
};

const showerEnclosure: Builder = (color) => {
  const k = new Kit();
  k.box([0.9, 0.05, 0.9], [0, 0, 0], ceramic('#f4f3ef'), 0.01);
  const frame = metal(color, 0.3);
  for (const [x, z, w, d] of [[0, 0.44, 0.88, 0.012], [0.44, 0, 0.012, 0.88]] as const) k.box([w, 1.9, d], [x, 0.05, z], glass(), 0);
  for (const [x, z] of [[0.44, 0.44], [-0.44, 0.44], [0.44, -0.44]]) k.box([0.025, 1.9, 0.025], [x, 0.05, z], frame, 0.004);
  k.box([0.88, 0.025, 0.025], [0, 1.94, 0.44], frame, 0.004).box([0.025, 0.025, 0.88], [0.44, 1.94, 0], frame, 0.004);
  k.rod([-0.42, 0.05, -0.42], [-0.42, 2.05, -0.42], 0.012, frame).rod([-0.42, 2.05, -0.42], [-0.2, 2.05, -0.2], 0.012, frame);
  k.cyl(0.11, 0.11, 0.012, [-0.2, 2.03, -0.2], frame, 24);
  k.rod([0, 0.2, 0.44], [0, 1.6, 0.44], 0.01, frame);
  return k.group;
};

const pedestalBasin: Builder = (color) => {
  const k = new Kit();
  const c = ceramic(color);
  k.lathe([[0.001, 0], [0.12, 0], [0.09, 0.15], [0.08, 0.7]], [0, 0, -0.05], c);
  k.box([0.55, 0.14, 0.42], [0, 0.72, 0], c, 0.05).box([0.42, 0.02, 0.28], [0, 0.85, 0.03], matte('#d8dcdc', 0.15), 0.02);
  for (const x of [-0.14, 0.14]) k.cyl(0.02, 0.02, 0.06, [x, 0.86, -0.15], CHROME(), 12).cyl(0.025, 0.025, 0.015, [x, 0.92, -0.15], CHROME(), 12);
  return k.group;
};

const towelLadder: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  for (const x of [-0.22, 0.22]) k.rod([x, 0, 0.18], [x * 0.8, 1.6, -0.1], 0.02, m);
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.6) / 5.4;
    k.rod([-0.22 + 0.044 * t, t * 1.6, 0.18 - 0.28 * t], [0.22 - 0.044 * t, t * 1.6, 0.18 - 0.28 * t], 0.012, m);
  }
  k.box([0.36, 0.5, 0.02], [0, 0.85, 0.0], fabric('#d8d0c2'), 0.01, [0.18, 0, 0]);
  return k.group;
};

/** The cabinet, control strip and door ring a washing machine and a dryer share. */
function laundryBody(color: string) {
  const k = new Kit();
  k.box([0.6, 0.85, 0.6], [0, 0, 0], matte(color, 0.4), 0.02);
  k.box([0.58, 0.1, 0.01], [0, 0.73, 0.3], matte('#e4e2dc', 0.4), 0.004);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 10, 32).translate(0, 0.38, 0.3), STEEL());
  ring.castShadow = true;
  k.add(ring);
  return k;
}

const washingMachine: Builder = (color) => {
  const k = laundryBody(color);
  // Detergent drawer on the left, a dial on the right.
  k.box([0.14, 0.05, 0.12], [-0.18, 0.75, 0.25], matte('#e4e2dc', 0.4), 0.006);
  k.cyl(0.035, 0.035, 0.03, [0.15, 0.78, 0.3], STEEL(), 20, [Math.PI / 2, 0, 0]);
  k.box([0.08, 0.025, 0.004], [0.02, 0.78, 0.306], glow('#ffb84a', 0.8), 0);
  // The steel drum with its paddles shows through the glass door.
  k.cyl(0.17, 0.17, 0.004, [0, 0.38, 0.302], matte('#5a5d61', 0.35, 0.7), 32, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    k.box([0.06, 0.02, 0.01], [Math.cos(a) * 0.12, 0.37 + Math.sin(a) * 0.12, 0.305], matte('#8d9296', 0.4, 0.6), 0.004, [0, 0, a]);
  }
  k.cyl(0.17, 0.17, 0.01, [0, 0.38, 0.31], glass(), 32, [Math.PI / 2, 0, 0]);
  return k.group;
};

const tumbleDryer: Builder = (color) => {
  const k = laundryBody(color);
  // A long water tank drawer on the left, a big programme dial in the middle, a display on the right.
  k.box([0.22, 0.06, 0.012], [-0.16, 0.75, 0.3], matte('#e4e2dc', 0.4), 0.006);
  k.box([0.1, 0.012, 0.012], [-0.16, 0.77, 0.31], matte('#b9bcc0', 0.4), 0.004);
  k.cyl(0.05, 0.05, 0.035, [0.05, 0.78, 0.3], STEEL(), 28, [Math.PI / 2, 0, 0]);
  k.box([0.09, 0.03, 0.004], [0.19, 0.765, 0.306], glow('#5fc8ff', 0.8), 0);
  // A solid, smoked door: no water to watch.
  k.cyl(0.175, 0.175, 0.02, [0, 0.38, 0.3], matte('#2b2d31', 0.25, 0.2), 40, [Math.PI / 2, 0, 0]);
  k.cyl(0.12, 0.12, 0.004, [0, 0.38, 0.32], matte('#3d4046', 0.2, 0.3), 40, [Math.PI / 2, 0, 0]);
  // Air vents along the bottom.
  for (let i = 0; i < 7; i++) k.box([0.44, 0.008, 0.006], [0, 0.04 + i * 0.016, 0.302], matte('#9a9da1', 0.5), 0.002);
  return k.group;
};

const radiator: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.35);
  const n = 14;
  for (let i = 0; i < n; i++) k.box([0.045, 0.6, 0.08], [-0.33 + i * 0.05, 0, 0], m, 0.015);
  for (const y of [0.05, 0.55]) k.cyl(0.015, 0.015, 0.7, [-0.35, y, 0], m, 12, [0, 0, -Math.PI / 2]);
  k.cyl(0.02, 0.02, 0.05, [0.4, 0.04, 0], CHROME(), 12, [0, 0, Math.PI / 2]).cyl(0.025, 0.025, 0.05, [0.44, 0.05, 0], CHROME(), 12);
  return k.group;
};

const ironingBoard: Builder = (color) => {
  const k = new Kit();
  const shape = new THREE.Shape().moveTo(-0.6, -0.19).lineTo(0.35, -0.19).quadraticCurveTo(0.65, -0.12, 0.7, 0).quadraticCurveTo(0.65, 0.12, 0.35, 0.19).lineTo(-0.6, 0.19).lineTo(-0.6, -0.19);
  const top = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.85, 0);
  k.add(Object.assign(new THREE.Mesh(top, fabric(color)), { castShadow: true }));
  for (const s of [-1, 1]) k.rod([s * 0.35, 0, -0.15], [-s * 0.15, 0.85, 0], 0.012, CHROME()).rod([s * 0.35, 0, 0.15], [-s * 0.15, 0.85, 0], 0.012, CHROME());
  k.box([0.22, 0.12, 0.1], [0.3, 0.875, 0], matte('#f4f1ea', 0.4), 0.03).box([0.2, 0.01, 0.1], [0.3, 0.875, 0], STEEL(), 0.004);
  return k.group;
};

const laundryBasket: Builder = (color) => {
  const k = new Kit();
  k.lathe([[0.001, 0], [0.2, 0], [0.24, 0.5], [0.25, 0.52]], [0, 0, 0], matte(color, 0.95));
  k.ball(0.18, [0, 0.48, 0], fabric('#e6e2da'), [1, 0.4, 1]);
  return k.group;
};

const standingDesk: Builder = (color) => {
  const k = new Kit();
  const m = matte(BLACK, 0.4);
  for (const x of [-0.6, 0.6]) {
    k.box([0.07, 1.0, 0.07], [x, 0.05, 0], m, 0.01).box([0.08, 0.04, 0.65], [x, 0.0, 0], m, 0.01);
  }
  k.box([1.3, 0.05, 0.08], [0, 0.95, 0], m, 0.008);
  k.box([1.5, 0.03, 0.75], [0, 1.05, 0], wood(color, 0.5), 0.008);
  k.box([0.06, 0.03, 0.04], [0.65, 1.0, 0.36], matte('#2a2b2e', 0.4), 0.006).box([0.03, 0.008, 0.004], [0.65, 1.02, 0.381], glow('#7ac8ff', 0.8), 0);
  return k.group;
};

const monitor: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.4);
  k.box([0.22, 0.015, 0.18], [0, 0, 0], m, 0.006).box([0.04, 0.26, 0.03], [0, 0.015, -0.04], m, 0.006);
  k.box([0.62, 0.37, 0.03], [0, 0.17, -0.01], m, 0.008);
  addScreen(k, 0.6, 0.34, [0, 0.185, 0.006], screenMaterial('desktop', '#4f6f9a', 0.5));
  return k.group;
};

const filingCabinet: Builder = (color) => {
  const k = new Kit();
  const m = painted(color, 0.4, 0.3);
  k.box([0.45, 1.0, 0.6], [0, 0, 0], m, 0.008);
  for (let i = 0; i < 3; i++) {
    k.box([0.42, 0.31, 0.015], [0, 0.02 + i * 0.325, 0.3], m, 0.004);
    k.box([0.16, 0.025, 0.03], [0, 0.25 + i * 0.325, 0.32], STEEL(), 0.006).box([0.08, 0.04, 0.003], [0, 0.18 + i * 0.325, 0.309], matte('#f4f1ea', 0.6), 0);
  }
  return k.group;
};

const deskLamp: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.35, 0.3);
  k.cyl(0.08, 0.09, 0.025, [0, 0, 0], m, 24);
  k.rod([0, 0.025, 0], [0.04, 0.3, -0.05], 0.009, m).rod([0.04, 0.3, -0.05], [0.18, 0.42, 0.05], 0.009, m);
  k.lathe([[0.025, 0.06], [0.04, 0.03], [0.08, -0.06]], [0.2, 0.42, 0.07], Object.assign(m.clone(), { side: THREE.DoubleSide }));
  k.ball(0.022, [0.2, 0.37, 0.07], glow('#fff1d0', 2));
  return k.group;
};

const chandelier: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.3);
  // Origin at the bottom; hangs from the ceiling at the top.
  k.cyl(0.08, 0.06, 0.03, [0, 0.87, 0], m, 20).rod([0, 0.87, 0], [0, 0.4, 0], 0.008, m);
  k.lathe([[0.001, 0.0], [0.05, 0.05], [0.06, 0.12], [0.02, 0.2]], [0, 0.22, 0], m);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 0.38;
    const z = Math.sin(a) * 0.38;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(x * 0.7, 0.05, z * 0.7), new THREE.Vector3(x, 0.2, z));
    k.add(Object.assign(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.008, 6), m), { castShadow: true }));
    k.cyl(0.025, 0.02, 0.03, [x, 0.2, z], m, 12).cyl(0.012, 0.012, 0.1, [x, 0.23, z], matte('#f4f1ea', 0.4), 10).ball(0.015, [x, 0.35, z], glow('#ffd9a0', 2.4), [0.7, 1.3, 0.7]);
    for (let j = 0; j < 3; j++) k.ball(0.012, [Math.cos(a + 0.2) * 0.3, 0.15 - j * 0.05, Math.sin(a + 0.2) * 0.3], glass());
  }
  return k.group;
};

const ceilingFan: Builder = (color) => {
  const k = new Kit();
  const m = metal('#d4d7da', 0.25);
  k.cyl(0.08, 0.06, 0.04, [0, 0.42, 0], m, 20).rod([0, 0.42, 0], [0, 0.2, 0], 0.012, m);
  k.cyl(0.11, 0.11, 0.1, [0, 0.1, 0], m, 24);
  k.lathe([[0.001, 0], [0.1, 0.0], [0.1, 0.03], [0.001, 0.06]], [0, 0.04, 0], matte('#f4f1ea', 0.3));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.box([0.62, 0.012, 0.13], [Math.cos(a) * 0.42, 0.13, Math.sin(a) * 0.42], wood(color, 0.5), 0.004, [0.08, -a, 0]);
  }
  k.ball(0.05, [0, 0.03, 0], glow('#fff1d0', 1.6), [1, 0.5, 1]);
  return k.group;
};

const arcLamp: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.3);
  k.box([0.32, 0.12, 0.22], [0, 0, 0], matte('#e9e4da', 0.4), 0.02);
  const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(0, 2.2, 0), new THREE.Vector3(0.9, 2.4, 0), new THREE.Vector3(1.5, 1.9, 0));
  k.add(Object.assign(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.014, 8), m), { castShadow: true }));
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(1.5, 1.68, 0), Object.assign(m.clone(), { side: THREE.DoubleSide }));
  shade.castShadow = true;
  k.add(shade);
  k.ball(0.04, [1.5, 1.7, 0], glow('#fff1d0', 2));
  k.group.children.forEach((c) => (c.position.x -= 0.6));
  return k.group;
};

const pendantCluster: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.25, 0.25, 0.03, [0, 0.97, 0], matte('#202225', 0.5), 24);
  const drops = [[0, 0, 0.35], [0.14, 0.1, 0.5], [-0.12, 0.13, 0.25], [0.05, -0.15, 0.45], [-0.15, -0.08, 0.6]];
  for (const [x, z, y] of drops) {
    k.rod([x, 0.97, z], [x, y + 0.14, z], 0.003, matte('#202225'));
    k.ball(0.09, [x, y + 0.07, z], new THREE.MeshPhysicalMaterial({ color, roughness: 0.1, transmission: 0.5, transparent: true, opacity: 0.7 }));
    k.ball(0.02, [x, y + 0.07, z], glow('#ffd9a0', 2.4));
  }
  return k.group;
};

export const utilityBuilders = {
  dishwasher, doubleRange, hood, pantry, americanFridge, microwave, coffeeMachine,
  rollTopBath, doubleVanity, showerEnclosure, pedestalBasin, towelLadder,
  washingMachine, tumbleDryer, radiator, ironingBoard, laundryBasket,
  standingDesk, monitor, filingCabinet, deskLamp, chandelier, ceilingFan, arcLamp, pendantCluster,
};
