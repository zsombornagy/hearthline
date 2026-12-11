/** Gaming setups, retro computers and games-room tables. */
import * as THREE from 'three';
import { fabric, glow, Kit, matte, metal, wood, type V3 } from '../kit';
import { addScreen, screenMaterial, type Channel } from '../screens';
import type { Builder } from '../kit';

const BLACK = '#18191c';
const ROT_X: V3 = [Math.PI / 2, 0, 0];
const screen = (k: Kit, w: number, h: number, at: V3, tone = '#3d6fb8', channel: Channel = 'desktop') => {
  k.box([w, h, 0.03], at, matte(BLACK, 0.3), 0.006);
  addScreen(k, w - 0.02, h - 0.02, [at[0], at[1] + 0.01, at[2] + 0.016], screenMaterial(channel, tone, 0.7));
};

const gamingDesk: Builder = (color) => {
  const k = new Kit();
  k.box([1.6, 0.03, 0.75], [0, 0.73, 0], matte(BLACK, 0.4), 0.006);
  for (const x of [-0.75, 0.75]) k.box([0.06, 0.73, 0.6], [x, 0, 0], matte(BLACK, 0.4), 0.01);
  k.box([1.58, 0.01, 0.02], [0, 0.72, 0.37], glow(color, 1.6), 0);
  for (const [x, a] of [[-0.33, 0.25], [0.33, -0.25]] as const) {
    k.rod([x * 0.7, 0.76, -0.25], [x * 0.7, 1.0, -0.25], 0.015, matte(BLACK, 0.4));
    const g = new Kit();
    screen(g, 0.62, 0.38, [0, 0, 0], a > 0 ? '#3d6fb8' : '#b84a8f');
    g.group.position.set(x, 0.92, -0.2);
    g.group.rotation.y = a;
    k.add(g.group);
  }
  k.box([0.45, 0.025, 0.15], [-0.05, 0.76, 0.12], matte(BLACK, 0.4), 0.006).box([0.43, 0.004, 0.13], [-0.05, 0.786, 0.12], glow(color, 0.6), 0);
  k.box([0.3, 0.003, 0.3], [0.38, 0.76, 0.12], fabric('#202225'), 0).box([0.06, 0.03, 0.1], [0.4, 0.763, 0.12], matte(BLACK, 0.3), 0.012);
  k.ball(0.1, [-0.6, 0.86, -0.15], matte(BLACK, 0.4), [0.8, 0.5, 0.9]);
  return k.group;
};

const gamingChair: Builder = (color) => {
  const k = new Kit();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.rod([0, 0.09, 0], [Math.cos(a) * 0.32, 0.06, Math.sin(a) * 0.32], 0.02, matte(BLACK, 0.4)).ball(0.03, [Math.cos(a) * 0.32, 0.03, Math.sin(a) * 0.32], matte(BLACK));
  }
  k.cyl(0.03, 0.03, 0.34, [0, 0.09, 0], metal('#8d9296', 0.3));
  k.box([0.54, 0.1, 0.52], [0, 0.43, 0], fabric(BLACK), 0.04);
  for (const s of [-1, 1]) k.box([0.08, 0.12, 0.48], [s * 0.24, 0.47, 0], fabric(color), 0.04);
  k.box([0.54, 0.85, 0.1], [0, 0.55, -0.26], fabric(BLACK), 0.045, [-0.12, 0, 0]);
  for (const s of [-1, 1]) k.box([0.1, 0.8, 0.12], [s * 0.24, 0.57, -0.25], fabric(color), 0.045, [-0.12, 0, 0]);
  k.box([0.25, 0.12, 0.08], [0, 1.18, -0.36], fabric(BLACK), 0.04, [-0.12, 0, 0]);
  k.box([0.28, 0.16, 0.08], [0, 0.72, -0.18], fabric(color), 0.04, [-0.12, 0, 0]);
  for (const s of [-1, 1]) k.box([0.06, 0.03, 0.26], [s * 0.31, 0.68, -0.02], matte(BLACK), 0.012).box([0.03, 0.22, 0.04], [s * 0.31, 0.46, -0.05], matte(BLACK, 0.4));
  return k.group;
};

const gamingPC: Builder = (color) => {
  const k = new Kit();
  k.box([0.22, 0.48, 0.46], [0, 0.02, 0], matte(BLACK, 0.35), 0.01);
  k.box([0.004, 0.42, 0.4], [0.111, 0.05, 0], new THREE.MeshPhysicalMaterial({ color: '#202830', roughness: 0.05, transparent: true, opacity: 0.45 }), 0);
  for (const y of [0.15, 0.3, 0.42]) k.cyl(0.055, 0.055, 0.01, [0.1, y, 0.12], glow(color, 1.5), 24, [0, 0, Math.PI / 2]);
  k.box([0.004, 0.3, 0.004], [0.112, 0.12, -0.12], glow(color, 1.5), 0);
  return k.group;
};

const racingSim: Builder = (color) => {
  const k = new Kit();
  k.box([0.55, 0.06, 1.4], [0, 0, 0], matte(BLACK, 0.4), 0.01);
  k.box([0.5, 0.12, 0.5], [0, 0.22, 0.25], fabric(color), 0.05).box([0.5, 0.7, 0.12], [0, 0.3, 0.55], fabric(color), 0.05, [-0.45, 0, 0]);
  k.box([0.06, 0.55, 0.06], [0, 0.06, -0.35], matte(BLACK, 0.4)).box([0.3, 0.04, 0.2], [0, 0.6, -0.33], matte(BLACK, 0.4), 0.008);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 10, 32).rotateX(-0.4).translate(0, 0.78, -0.22), matte(BLACK, 0.4));
  wheel.castShadow = true;
  k.add(wheel);
  k.box([0.25, 0.08, 0.18], [0, 0.06, -0.55], matte(BLACK, 0.4), 0.01, [0.3, 0, 0]);
  k.box([0.06, 0.9, 0.06], [0, 0.06, -0.68], matte(BLACK, 0.4));
  screen(k, 1.0, 0.58, [0, 0.95, -0.66], '#d97a3a', 'racing');
  return k.group;
};

const arcade: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.4);
  for (const s of [-1, 1]) {
    const side = new THREE.Shape([new THREE.Vector2(-0.35, 0), new THREE.Vector2(0.35, 0), new THREE.Vector2(0.35, 0.95), new THREE.Vector2(0.15, 1.05), new THREE.Vector2(0.05, 1.55), new THREE.Vector2(0.12, 1.85), new THREE.Vector2(-0.35, 1.85)]);
    const g = new THREE.ExtrudeGeometry(side, { depth: 0.025, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s * 0.31 + (s > 0 ? 0.025 : 0), 0, 0);
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    k.add(o);
  }
  k.box([0.6, 0.95, 0.62], [0, 0, -0.04], matte(BLACK, 0.5), 0.004);
  k.box([0.6, 0.06, 0.28], [0, 0.95, 0.18], matte(BLACK, 0.5), 0.004, [0.15, 0, 0]);
  k.cyl(0.012, 0.012, 0.07, [-0.12, 1.0, 0.2], metal('#c8cbce', 0.3), 10).ball(0.025, [-0.12, 1.08, 0.2], matte('#e85a4f', 0.3));
  for (let i = 0; i < 4; i++) k.cyl(0.02, 0.02, 0.015, [0.02 + (i % 2) * 0.07, 1.0, 0.15 + Math.floor(i / 2) * 0.07], matte(['#4fa3d9', '#f2b134', '#5bb86a', '#e85a4f'][i], 0.3), 16);
  k.box([0.58, 0.5, 0.03], [0, 1.05, -0.04], matte(BLACK, 0.3), 0.004, [-0.2, 0, 0]);
  addScreen(k, 0.5, 0.42, [0, 1.09, -0.02], screenMaterial('arcade', '#5a3ab8', 0.9), [-0.2, 0, 0]);
  k.box([0.6, 0.22, 0.04], [0, 1.62, 0.08], glow('#f2b134', 1.2), 0.004);
  k.box([0.62, 0.04, 0.7], [0, 1.85, -0.0], m, 0.004);
  return k.group;
};

const pinball: Builder = (color) => {
  const k = new Kit();
  const m = matte(color, 0.4);
  k.legs(0.68, 1.3, 0.8, 0.025, metal('#c8cbce', 0.3), 0.04);
  k.box([0.7, 0.22, 1.35], [0, 0.78, 0], m, 0.01, [0.06, 0, 0]);
  k.box([0.66, 0.004, 1.3], [0, 1.0, 0], glow('#2a6ab8', 0.35), 0, [0.06, 0, 0]);
  for (const [x, z] of [[-0.15, -0.3], [0.12, -0.38], [0.0, -0.15]]) k.cyl(0.05, 0.05, 0.05, [x, 1.0 + 0.06 * (0.65 - z) * 0 + 0.04, z], glow('#e85a4f', 1.2), 20);
  k.box([0.7, 0.75, 0.12], [0, 0.95, -0.66], m, 0.01);
  k.box([0.62, 0.55, 0.002], [0, 1.08, -0.599], glow('#f2b134', 0.9), 0);
  return k.group;
};

const retroPC: Builder = (color) => {
  const k = new Kit();
  const b = matte(color, 0.6);
  k.box([0.42, 0.14, 0.4], [0, 0, 0], b, 0.006);
  k.box([0.14, 0.03, 0.003], [-0.1, 0.09, 0.2], matte('#2a2520', 0.6), 0).box([0.02, 0.02, 0.003], [0.15, 0.04, 0.2], glow('#5bd96a', 1), 0);
  // A CRT monitor on top.
  k.box([0.38, 0.32, 0.34], [0, 0.14, -0.02], b, 0.02);
  k.box([0.3, 0.25, 0.2], [0, 0.18, -0.25], b, 0.04);
  addScreen(k, 0.3, 0.23, [0, 0.18, 0.155], screenMaterial('retro', '#3ab86a', 0.5));
  // Keyboard in front.
  k.box([0.45, 0.03, 0.17], [0, 0, 0.32], b, 0.006);
  for (let r = 0; r < 4; r++) k.box([0.4, 0.012, 0.025], [0, 0.03, 0.26 + r * 0.032], matte('#bfb6a0', 0.6), 0.002);
  return k.group;
};

const homeComputer: Builder = (color) => {
  const k = new Kit();
  const g = new THREE.Shape([new THREE.Vector2(-0.1, 0), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.1, 0.03), new THREE.Vector2(-0.1, 0.07)]);
  const body = new THREE.ExtrudeGeometry(g, { depth: 0.4, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.2, 0, 0);
  const o = new THREE.Mesh(body, matte(color, 0.6));
  o.castShadow = o.receiveShadow = true;
  k.add(o);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) k.box([0.018, 0.012, 0.018], [-0.16 + c * 0.024, 0.065 - r * 0.009, -0.06 + r * 0.026], matte(r === 0 && c > 10 ? '#c8913a' : '#3a2f28', 0.5), 0.002);
  k.box([0.03, 0.006, 0.006], [0.15, 0.035, 0.09], glow('#e85a4f', 1.2), 0);
  // Joystick and a cassette deck.
  k.box([0.08, 0.025, 0.08], [0.3, 0, 0], matte(BLACK, 0.5), 0.008).rod([0.3, 0.025, 0], [0.3, 0.1, 0], 0.006, matte(BLACK)).ball(0.012, [0.3, 0.1, 0], matte('#e85a4f', 0.3));
  k.box([0.15, 0.05, 0.12], [-0.3, 0, 0], matte(color, 0.6), 0.006);
  return k.group;
};

const crtSetup: Builder = (color) => {
  const k = new Kit();
  k.box([1.0, 0.45, 0.45], [0, 0, 0], wood(color, 0.5), 0.006);
  k.box([0.9, 0.18, 0.01], [0, 0.04, 0.225], matte('#1e1c1a', 0.9), 0);
  k.box([0.28, 0.07, 0.2], [-0.2, 0.08, 0.05], matte('#4a4a52', 0.5), 0.01);
  k.box([0.62, 0.5, 0.45], [0, 0.45, -0.02], matte('#2a2b2e', 0.5), 0.03);
  k.box([0.46, 0.4, 0.3], [0, 0.5, -0.28], matte('#2a2b2e', 0.5), 0.06);
  addScreen(k, 0.5, 0.38, [0, 0.5, 0.21], screenMaterial('retro', '#b8603a', 0.55));
  for (const x of [-0.06, 0.06]) k.box([0.06, 0.015, 0.1], [0.3 + x * 1.5, 0.45, 0.12], matte('#8d9296', 0.5), 0.008);
  return k.group;
};

const console: Builder = (color) => {
  const k = new Kit();
  k.box([0.3, 0.08, 0.26], [0, 0, 0], matte(color, 0.35), 0.02);
  k.box([0.3, 0.004, 0.002], [0, 0.045, 0.131], glow('#4fa3d9', 1.2), 0);
  for (const s of [-1, 1]) {
    k.box([0.14, 0.035, 0.08], [0.06 * s + 0.08, 0, 0.22], matte(color === '#f4f3ef' ? '#26272a' : '#f4f3ef', 0.35), 0.02, [0, s * 0.3, 0]);
  }
  return k.group;
};

const neonSign: Builder = (color) => {
  const k = new Kit();
  k.box([0.9, 0.4, 0.015], [0, 0, -0.01], new THREE.MeshPhysicalMaterial({ color: '#d8e0e8', transparent: true, opacity: 0.2, roughness: 0.1 }), 0);
  const tube = (pts: [number, number][]) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0.01)));
    const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.008, 6, false), glow(color, 2.4));
    k.add(o);
  };
  // A game controller outline and a play arrow.
  tube([[-0.38, 0.12], [-0.3, 0.3], [-0.12, 0.28], [0.0, 0.25], [0.12, 0.28], [0.3, 0.3], [0.38, 0.12], [0.25, 0.08], [0.12, 0.17], [-0.12, 0.17], [-0.25, 0.08], [-0.38, 0.12]]);
  tube([[-0.25, 0.18], [-0.25, 0.24]]);
  tube([[-0.28, 0.21], [-0.22, 0.21]]);
  for (const [x, y] of [[0.22, 0.24], [0.27, 0.2], [0.17, 0.2]]) k.ball(0.014, [x, y, 0.01], glow(color, 2.4));
  return k.group;
};

const gameShelf: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  // An open carcass: sides, back and five shelves.
  for (const x of [-0.59, 0.59]) k.box([0.02, 1.4, 0.32], [x, 0, 0], m, 0.004);
  k.box([1.16, 1.4, 0.01], [0, 0, -0.155], matte('#2a2520', 0.9), 0);
  for (let r = 0; r < 5; r++) k.box([1.16, 0.02, 0.32], [0, r * 0.345, 0], m, 0.003);
  for (let r = 0; r < 4; r++) {
    const y = 0.02 + r * 0.345;
    let x = -0.54;
    for (let i = 0; x < 0.5; i++) {
      const w = 0.015 + ((i * 7 + r) % 3) * 0.004;
      if ((i + r) % 9 === 8) {
        k.box([0.14, 0.12, 0.1], [x + 0.08, y, 0.02], matte(['#e85a4f', '#4fa3d9', '#f2b134'][r % 3], 0.4), 0.02);
        x += 0.18;
        continue;
      }
      k.box([w - 0.002, 0.19, 0.14], [x + w / 2, y, 0.0], matte(['#1b5fb8', '#c0392b', '#2a8a4a', '#18191c', '#e3b04b', '#f4f1ea'][(i * 5 + r) % 6], 0.5), 0.002);
      x += w;
    }
  }
  return k.group;
};

const poolTable: Builder = (color) => {
  const k = new Kit();
  const m = wood('#4a3526', 0.35);
  for (const x of [-1.1, 1.1]) for (const z of [-0.55, 0.55]) k.cyl(0.07, 0.05, 0.62, [x, 0, z], m, 12);
  k.box([2.5, 0.18, 1.4], [0, 0.62, 0], m, 0.02);
  k.box([2.3, 0.02, 1.2], [0, 0.8, 0], fabric(color), 0);
  for (const s of [-1, 1]) k.box([2.3, 0.05, 0.05], [0, 0.8, s * 0.6], fabric(color), 0.015).box([0.05, 0.05, 1.2], [s * 1.15, 0.8, 0], fabric(color), 0.015);
  for (const x of [-1.15, 0, 1.15]) for (const z of [-0.6, 0.6]) k.cyl(0.05, 0.05, 0.003, [x, 0.82, z], matte('#0b0c0e', 1), 16);
  const balls = ['#f4f1ea', '#e3b04b', '#1b5fb8', '#c0392b', '#5a2d8a', '#e8781e', '#2a8a4a', '#7a1f1f', '#111214'];
  balls.forEach((c, i) => k.ball(0.028, [i === 0 ? -0.6 : 0.45 + Math.floor((i - 1) / 3) * 0.05, 0.848, i === 0 ? 0 : ((i - 1) % 3) * 0.058 - 0.058 + (Math.floor((i - 1) / 3) % 2) * 0.029], matte(c, 0.15)));
  k.rod([-1.0, 0.85, 0.2], [0.1, 0.85, 0.42], 0.008, wood('#d4bd98', 0.4));
  return k.group;
};

const foosball: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  k.legs(1.3, 0.7, 0.62, 0.04, m, 0.06);
  k.box([1.4, 0.25, 0.75], [0, 0.62, 0], m, 0.01);
  k.box([1.3, 0.01, 0.65], [0, 0.7, 0], fabric('#2a8a4a'), 0);
  for (let i = 0; i < 8; i++) {
    const x = -0.56 + i * 0.16;
    k.rod([x, 0.82, -0.55], [x, 0.82, 0.55], 0.008, metal('#c8cbce', 0.3));
    const n = [1, 2, 5, 3][i < 4 ? i : 7 - i];
    for (let j = 0; j < n; j++) {
      const z = (j - (n - 1) / 2) * (0.5 / Math.max(n, 2));
      k.box([0.03, 0.1, 0.04], [x, 0.74, z], matte(i % 2 ? '#c0492f' : '#1b5fb8', 0.4), 0.008);
    }
    k.cyl(0.02, 0.02, 0.08, [x, 0.82 - 0.04, i % 2 ? 0.6 : -0.6], matte(BLACK), 12, ROT_X);
  }
  return k.group;
};

const tableTennis: Builder = (color) => {
  const k = new Kit();
  k.legs(2.4, 1.3, 0.73, 0.03, metal('#26272a', 0.4), 0.2);
  k.box([2.74, 0.03, 1.525], [0, 0.73, 0], matte(color, 0.4), 0.004);
  k.box([2.74, 0.002, 0.02], [0, 0.761, 0], matte('#f4f1ea', 0.4), 0).box([0.02, 0.002, 1.525], [0, 0.761, 0], matte('#f4f1ea', 0.4), 0);
  k.box([0.01, 0.15, 1.7], [0, 0.76, 0], new THREE.MeshStandardMaterial({ color: '#f4f1ea', transparent: true, opacity: 0.55 }), 0);
  k.cyl(0.075, 0.075, 0.01, [0.6, 0.762, 0.3], matte('#c0392b', 0.5), 24).ball(0.02, [-0.4, 0.78, -0.2], matte('#f4f1ea', 0.3));
  return k.group;
};

const dartboard: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.24, 0.24, 0.04, [0, 0.24, -0.02], matte(BLACK, 0.8), 40, ROT_X);
  for (let i = 0; i < 20; i++) {
    const g = new THREE.CircleGeometry(0.2, 1, (i / 20) * Math.PI * 2, Math.PI / 10);
    const o = new THREE.Mesh(g, matte(i % 2 ? '#e8e0c8' : '#1b1c1f', 0.8));
    o.position.set(0, 0.24, 0.001);
    k.add(o);
  }
  for (const [r, c] of [[0.2, color], [0.13, color]] as const) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.012, r, 40), matte(c, 0.7));
    ring.position.set(0, 0.24, 0.002);
    k.add(ring);
  }
  k.cyl(0.016, 0.016, 0.003, [0, 0.24, 0.002], matte('#c0392b', 0.6), 20, ROT_X);
  return k.group;
};

export const gamingBuilders = {
  gamingDesk, gamingChair, gamingPC, racingSim, arcade, pinball, retroPC, homeComputer, crtSetup, gameConsole: console, neonSign, gameShelf, poolTable, foosball, tableTennis, dartboard,
};
