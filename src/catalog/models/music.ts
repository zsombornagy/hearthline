/** Instruments, amplification and acoustic treatment for music and rehearsal rooms. */
import * as THREE from 'three';
import { fabric, glow, Kit, matte, metal, wood, type V3 } from '../kit';
import type { Builder } from '../models';

const BLACK = '#1b1c1f';
/** The variant colour that means natural wood. */
export const WOOD = '#a87f55';
const CHROME = () => metal('#d4d7da', 0.2);
const brass = () => metal('#c9a25e', 0.3);
const ROT_X: V3 = [Math.PI / 2, 0, 0];

/** A drum shell with heads and lugs, lying with its axis along y. */
function drum(k: Kit, r: number, depth: number, at: V3, shell: THREE.Material, rot?: V3, front?: string) {
  const g = new Kit();
  g.cyl(r, r, depth, [0, 0, 0], shell, 32);
  // Hoops are open rings so the heads inside them show.
  for (const y of [depth, 0]) g.add(Object.assign(new THREE.Mesh(new THREE.TorusGeometry(r + 0.004, 0.007, 6, 32).rotateX(Math.PI / 2).translate(0, y, 0), CHROME()), { castShadow: true }));
  g.cyl(r - 0.001, r - 0.001, 0.002, [0, depth - 0.001, 0], matte('#f0ece4', 0.6), 32);
  if (front) g.cyl(r - 0.001, r - 0.001, 0.002, [0, -0.001, 0], matte(front, 0.5), 32).cyl(r * 0.45, r * 0.45, 0.002, [0, -0.003, 0], matte('#f0ece4', 0.6), 32);
  g.group.position.set(...at);
  if (rot) g.group.rotation.set(...rot);
  k.add(g.group);
}

function stand(k: Kit, at: V3, h: number) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.rod([at[0], at[1] + 0.12, at[2]], [at[0] + Math.cos(a) * 0.2, at[1], at[2] + Math.sin(a) * 0.2], 0.008, CHROME());
  }
  k.rod([at[0], at[1], at[2]], [at[0], at[1] + h, at[2]], 0.01, CHROME());
}

function cymbal(k: Kit, at: V3, r: number, h: number) {
  stand(k, at, h);
  k.lathe([[0.001, 0.02], [0.03, 0.018], [r, 0]], [at[0], at[1] + h, at[2]], brass());
}

const drumKit: Builder = (color) => {
  const k = new Kit();
  const shell = matte(color, 0.25, 0.3);
  // Bass drum on its side, toms on top, floor tom, snare, cymbals and a stool.
  drum(k, 0.28, 0.45, [0, 0.28, -0.2], shell, [Math.PI / 2, 0, 0], BLACK);
  drum(k, 0.12, 0.14, [-0.16, 0.65, 0.05], shell, [0.35, 0, 0.2]);
  drum(k, 0.13, 0.16, [0.16, 0.65, 0.05], shell, [0.35, 0, -0.2]);
  drum(k, 0.2, 0.35, [0.55, 0.12, 0.35], shell);
  for (const [x, z] of [[0.38, 0.2], [0.72, 0.2], [0.55, 0.52]]) k.rod([x, 0, z], [x, 0.14, z], 0.008, CHROME());
  stand(k, [-0.45, 0, 0.4], 0.5);
  drum(k, 0.18, 0.12, [-0.45, 0.5, 0.4], matte('#d4d7da', 0.25, 0.8));
  cymbal(k, [-0.75, 0, 0.3], 0.18, 0.85);
  k.lathe([[0.001, 0.02], [0.03, 0.018], [0.18, 0]], [-0.75, 0.82, 0.3], brass());
  cymbal(k, [-0.55, 0, -0.35], 0.23, 1.35);
  cymbal(k, [0.7, 0, -0.25], 0.26, 1.25);
  k.cyl(0.18, 0.18, 0.08, [0.1, 0.5, 0.95], fabric(BLACK), 24);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.rod([0.1, 0.5, 0.95], [0.1 + Math.cos(a) * 0.22, 0, 0.95 + Math.sin(a) * 0.22], 0.01, CHROME());
  }
  // Built with the drummer at +z; turn it so the drummer sits by the wall, facing the room.
  const outer = new THREE.Group();
  k.group.rotation.y = Math.PI;
  outer.add(k.group);
  return outer;
};

/** A guitar body outline in the XY plane, neck up, extruded to `thickness`. */
function guitarBody(electric: boolean) {
  const s = new THREE.Shape();
  if (electric) {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.2, 0, 0.2, 0.16, 0.13, 0.22);
    s.bezierCurveTo(0.16, 0.3, 0.17, 0.4, 0.1, 0.42);
    s.lineTo(0.05, 0.36);
    s.lineTo(-0.05, 0.36);
    s.lineTo(-0.12, 0.44);
    s.bezierCurveTo(-0.2, 0.4, -0.17, 0.28, -0.13, 0.22);
    s.bezierCurveTo(-0.2, 0.16, -0.2, 0, 0, 0);
  } else {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.26, 0, 0.24, 0.24, 0.13, 0.27);
    s.bezierCurveTo(0.2, 0.34, 0.18, 0.47, 0.0, 0.48);
    s.bezierCurveTo(-0.18, 0.47, -0.2, 0.34, -0.13, 0.27);
    s.bezierCurveTo(-0.24, 0.24, -0.26, 0, 0, 0);
  }
  return s;
}

function guitar(k: Kit, color: string, electric: boolean, bass = false) {
  const thick = electric ? 0.045 : 0.1;
  const body = new THREE.ExtrudeGeometry(guitarBody(electric), { depth: thick, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 16 });
  body.translate(0, 0, -thick / 2);
  const o = new THREE.Mesh(body, electric ? matte(color, 0.2, 0.2) : wood(color, 0.35));
  o.castShadow = o.receiveShadow = true;
  k.add(o);
  const neck = bass ? 0.75 : 0.56;
  const top = electric ? 0.36 : 0.46;
  k.box([0.05, neck, 0.025], [0, top, 0.0], wood('#4a3526', 0.4), 0.006);
  k.box([0.08, 0.17, 0.02], [0, top + neck, 0], electric ? matte(BLACK, 0.3) : wood('#4a3526', 0.4), 0.01);
  if (!electric) k.cyl(0.045, 0.045, 0.002, [0, 0.3, thick / 2 + 0.006], matte('#1a1410', 0.8), 24, ROT_X);
  else {
    k.box([0.14, 0.2, 0.003], [0.01, 0.08, thick / 2 + 0.005], matte('#f4f1ea', 0.4), 0.02);
    for (const y of [0.12, 0.22]) k.box([0.075, 0.02, 0.006], [0, y, thick / 2 + 0.008], CHROME(), 0.003);
  }
  for (let i = 0; i < (bass ? 4 : 6); i++) k.box([0.0015, neck + 0.15, 0.0015], [-0.015 + i * (0.03 / (bass ? 3 : 5)), 0.08, thick / 2 + 0.012], CHROME(), 0);
}

/** An A-frame stand holding a guitar upright. */
const guitarOnStand = (electric: boolean, bass = false): Builder => (color) => {
  const k = new Kit();
  for (const s of [-1, 1]) k.rod([s * 0.15, 0, 0.12], [0, 0.32, 0.06], 0.008, matte(BLACK, 0.4));
  k.rod([0, 0, -0.12], [0, 0.32, 0.06], 0.008, matte(BLACK, 0.4)).rod([0, 0.32, 0.06], [0, 0.75, -0.02], 0.008, matte(BLACK, 0.4));
  const g = new Kit();
  guitar(g, color, electric, bass);
  g.group.position.set(0, 0.12, 0.08);
  g.group.rotation.x = -0.18;
  k.add(g.group);
  return k.group;
};

/** A guitar hung on a wall hook; the back faces -z. */
const guitarHanger = (electric: boolean): Builder => (color) => {
  const k = new Kit();
  // The headstock rests on a hook near the top; the body hangs below.
  const top = (electric ? 0.36 : 0.46) + 0.56 + 0.12;
  k.box([0.08, 0.1, 0.02], [0, top - 0.05, -0.04], wood('#4a3526'), 0.006).rod([0, top, -0.03], [0, top, 0.03], 0.008, matte(BLACK, 0.4));
  const g = new Kit();
  guitar(g, color, electric);
  g.group.position.z = 0.01;
  k.add(g.group);
  return k.group;
};

const amp = (w: number, h: number, d: number, head = false): Builder => (color) => {
  const k = new Kit();
  const tolex = matte(color, 0.7);
  k.box([w, h, d], [0, 0, 0], tolex, 0.015);
  k.box([w - 0.06, h * (head ? 0.5 : 0.68), 0.01], [0, 0.03, d / 2], fabric(head ? '#26272a' : '#4a4337'), 0.004);
  k.box([w - 0.04, 0.08, 0.01], [0, h - 0.11, d / 2], matte('#d8d2c4', 0.4), 0.004);
  for (let i = 0; i < 6; i++) k.cyl(0.012, 0.012, 0.018, [-w / 2 + 0.08 + i * ((w - 0.16) / 5), h - 0.07, d / 2 + 0.008], matte(BLACK, 0.4), 12, ROT_X);
  k.box([0.12, 0.025, 0.02], [0, h, 0], matte(BLACK, 0.5), 0.008);
  return k.group;
};

const speaker = (w: number, h: number, d: number, drivers: number, stand = 0): Builder => (color) => {
  const k = new Kit();
  if (stand) {
    k.rod([0, 0, 0], [0, stand, 0], 0.018, matte(BLACK, 0.4));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      k.rod([0, 0.4, 0], [Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], 0.012, matte(BLACK, 0.4));
    }
  }
  k.box([w, h, d], [0, stand, 0], color === WOOD ? wood('#a87f55', 0.45) : matte(color, 0.6), 0.012);
  const r = Math.min(w * 0.38, h / (drivers * 2.4));
  for (let i = 0; i < drivers; i++) {
    const y = stand + h - (h / drivers) * (i + 0.5);
    const rr = i === 0 && drivers > 1 ? r * 0.4 : r;
    k.cyl(rr, rr, 0.012, [0, y, d / 2], matte('#2a2b2e', 0.5), 32, ROT_X).cyl(rr * 0.35, rr * 0.35, 0.02, [0, y, d / 2], matte('#3a3b3e', 0.3), 20, ROT_X);
  }
  return k.group;
};

const mixingDesk: Builder = (color) => {
  const k = new Kit();
  k.box([1.6, 0.03, 0.7], [0, 0.72, 0], wood(color, 0.45), 0.006);
  for (const x of [-0.75, 0.75]) k.box([0.04, 0.72, 0.65], [x, 0, 0], matte(BLACK, 0.5));
  k.box([0.9, 0.08, 0.45], [0, 0.75, 0.05], matte('#2a2b2e', 0.5), 0.01, [-0.1, 0, 0]);
  for (let i = 0; i < 16; i++) {
    k.box([0.012, 0.02, 0.06], [-0.4 + i * 0.053, 0.83, 0.12], matte('#d8d2c4', 0.4), 0.003);
    for (let j = 0; j < 4; j++) k.cyl(0.008, 0.008, 0.015, [-0.4 + i * 0.053, 0.83, -0.08 + j * 0.04], matte(['#e85a4f', '#f2b134', '#4fa3d9', '#d8d2c4'][j], 0.4), 10);
  }
  for (const x of [-0.6, 0.6]) k.box([0.18, 0.28, 0.22], [x, 0.75, -0.18], matte(BLACK, 0.5), 0.01).cyl(0.06, 0.06, 0.01, [x, 0.86, -0.065], matte('#2a2b2e', 0.4), 24, ROT_X);
  k.box([0.55, 0.32, 0.03], [0, 0.78, -0.3], matte('#111214', 0.3), 0.006).box([0.52, 0.29, 0.002], [0, 0.795, -0.284], glow('#5c86b8', 0.4), 0);
  return k.group;
};

const keyboard: Builder = (color) => {
  const k = new Kit();
  for (const s of [-1, 1]) k.rod([-0.35, 0, s * 0.18], [0.35, 0.75, -s * 0.18], 0.012, matte(BLACK, 0.4)).rod([0.35, 0, s * 0.18], [-0.35, 0.75, -s * 0.18], 0.012, matte(BLACK, 0.4));
  k.box([1.25, 0.1, 0.32], [0, 0.75, 0], matte(color, 0.4), 0.012);
  k.box([1.12, 0.025, 0.14], [0, 0.82, 0.07], matte('#f4f1ea', 0.35), 0.002);
  for (let i = 0; i < 36; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) k.box([0.016, 0.02, 0.085], [-0.54 + i * 0.031, 0.84, 0.045], matte(BLACK, 0.3), 0.002);
  for (let i = 0; i < 8; i++) k.cyl(0.01, 0.01, 0.012, [-0.5 + i * 0.05, 0.85, -0.08], matte('#d8d2c4', 0.4), 10);
  return k.group;
};

const upright: Builder = (color) => {
  const k = new Kit();
  const m = color === '#1b1c1f' ? matte(color, 0.08, 0.1) : wood(color, 0.25);
  k.box([1.45, 1.2, 0.55], [0, 0.05, -0.04], m, 0.01);
  k.box([1.4, 0.04, 0.24], [0, 0.72, 0.22], m, 0.006);
  k.box([1.24, 0.02, 0.16], [0, 0.72, 0.23], matte('#f4f1ea', 0.3), 0.002);
  for (let i = 0; i < 52; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) k.box([0.012, 0.018, 0.1], [-0.6 + i * 0.0238, 0.74, 0.2], matte(BLACK, 0.2), 0.002);
  for (const x of [-0.65, 0.65]) k.box([0.06, 0.7, 0.06], [x, 0, 0.25], m, 0.01);
  k.box([0.5, 0.25, 0.02], [0, 0.95, 0.24], m, 0.004, [-0.3, 0, 0]);
  for (const x of [-0.1, 0, 0.1]) k.box([0.03, 0.01, 0.1], [x, 0.05, 0.2], brass(), 0.003);
  // Bench.
  k.box([0.8, 0.05, 0.35], [0, 0.47, 0.65], m, 0.01).box([0.78, 0.04, 0.33], [0, 0.52, 0.65], fabric(BLACK), 0.01);
  k.legs(0.8, 0.35, 0.47, 0.02, m, 0.05);
  k.group.children.slice(-4).forEach((o) => (o.position.z += 0.65));
  return k.group;
};

const grand: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.06, 0.15);
  const s = new THREE.Shape();
  s.moveTo(-0.75, 0);
  s.lineTo(0.75, 0);
  s.lineTo(0.75, -0.6);
  s.bezierCurveTo(0.75, -1.4, 0.2, -1.2, 0.1, -1.6);
  s.bezierCurveTo(0.0, -2.0, -0.4, -2.0, -0.6, -1.9);
  s.bezierCurveTo(-0.75, -1.8, -0.75, -1.2, -0.75, 0);
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 24 });
  body.rotateX(Math.PI / 2).translate(0, 1.0, 0.95);
  const b = new THREE.Mesh(body, m);
  b.castShadow = b.receiveShadow = true;
  k.add(b);
  // The lid is hinged along the straight side and propped open on the curved side.
  const open = 0.6;
  const lid = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).translate(0.75, 0, 0).rotateZ(open).translate(-0.75, 1.0, 0.95), Object.assign(m.clone(), { side: THREE.DoubleSide }));
  lid.castShadow = true;
  k.add(lid);
  k.rod([0.5, 1.0, -0.5], [-0.75 + 1.35 * Math.cos(open), 1.0 + 1.35 * Math.sin(open) - 0.01, -0.5], 0.008, m);
  for (const [x, z] of [[-0.65, 0.85], [0.65, 0.85], [-0.4, -0.75]]) k.cyl(0.05, 0.04, 0.7, [x, 0, z], m, 16);
  k.box([1.42, 0.04, 0.22], [0, 0.72, 1.06], m, 0.006).box([1.24, 0.02, 0.15], [0, 0.73, 1.07], matte('#f4f1ea', 0.3), 0.002);
  for (let i = 0; i < 52; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) k.box([0.012, 0.018, 0.09], [-0.6 + i * 0.0238, 0.75, 1.04], matte(BLACK, 0.2), 0.002);
  return k.group;
};

const micStand: Builder = (color) => {
  const k = new Kit();
  stand(k, [0, 0, 0], 1.25);
  k.rod([0, 1.25, 0], [0, 1.42, 0.3], 0.008, matte(BLACK, 0.4));
  k.cyl(0.02, 0.018, 0.16, [0, 1.35, 0.33], matte(color, 0.4), 16, [0.9, 0, 0]);
  k.ball(0.028, [0, 1.44, 0.42], metal('#a8abae', 0.35));
  return k.group;
};

const acousticPanels: Builder = (color) => {
  const k = new Kit();
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const shade = (r + c) % 2 ? color : '#3d3e42';
    k.box([0.36, 0.36, 0.05], [-0.38 + c * 0.38, r * 0.38, 0], fabric(shade), 0.012);
  }
  return k.group;
};

const turntable: Builder = (color) => {
  const k = new Kit();
  k.box([0.45, 0.1, 0.36], [0, 0, 0], color === WOOD ? wood('#a87f55', 0.4) : matte(color, 0.4), 0.01);
  k.cyl(0.15, 0.15, 0.015, [-0.04, 0.1, 0], matte('#2a2b2e', 0.4), 40).cyl(0.145, 0.145, 0.003, [-0.04, 0.115, 0], matte('#111214', 0.25), 40).cyl(0.045, 0.045, 0.001, [-0.04, 0.118, 0], matte('#c0492f', 0.6), 24);
  k.rod([0.17, 0.13, -0.12], [0.05, 0.13, 0.08], 0.004, CHROME()).cyl(0.02, 0.02, 0.03, [0.17, 0.1, -0.12], CHROME(), 16);
  return k.group;
};

const recordShelf: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  k.box([1.5, 0.75, 0.4], [0, 0, 0], m, 0.006);
  for (let c = 0; c < 4; c++) {
    k.box([0.34, 0.33, 0.02], [-0.54 + c * 0.36, 0.03, 0.19], matte('#1e1c1a', 0.9), 0);
    for (let i = 0; i < 14; i++) k.box([0.008, 0.31, 0.3], [-0.68 + c * 0.36 + i * 0.022, 0.04, 0.03], matte(['#2a2b2e', '#c0492f', '#e3b04b', '#3d5a73', '#f4f1ea'][(i * 3 + c) % 5], 0.7), 0);
  }
  turntable(color === WOOD ? WOOD : '#26272a').children.forEach((o) => {
    o.position.y += 0.75;
    o.position.x -= 0.4;
    k.group.add(o.clone());
  });
  return k.group;
};

const hifi: Builder = (color) => {
  const k = new Kit();
  k.box([0.43, 0.12, 0.35], [0, 0, 0], metal(color, 0.35), 0.006);
  k.cyl(0.035, 0.035, 0.02, [0.12, 0.06, 0.175], metal('#a8abae', 0.3), 24, ROT_X).cyl(0.02, 0.02, 0.02, [-0.12, 0.06, 0.175], metal('#a8abae', 0.3), 16, ROT_X);
  k.box([0.12, 0.03, 0.003], [-0.05, 0.07, 0.176], glow('#7ac8ff', 0.6), 0.002);
  return k.group;
};

export const musicBuilders = {
  drumKit, electricGuitar: guitarOnStand(true), acousticGuitar: guitarOnStand(false), bassGuitar: guitarOnStand(true, true), guitarWall: guitarHanger(true),
  guitarAmp: amp(0.6, 0.48, 0.26), bassAmp: amp(0.6, 0.95, 0.42), paSpeaker: speaker(0.4, 0.62, 0.36, 2, 1.25), floorSpeaker: speaker(0.22, 1.05, 0.3, 3),
  studioMonitor: speaker(0.17, 0.27, 0.22, 2), subwoofer: speaker(0.36, 0.38, 0.36, 1), mixingDesk, keyboard, upright, grand, micStand, acousticPanels,
  turntable, recordShelf, hifi,
};
