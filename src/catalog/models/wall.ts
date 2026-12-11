/** Things that hang on a wall. The back faces -z; the origin is the bottom centre. */
import { ceramic, fabric, glow, Kit, matte, metal, mirrorGlass, painted, wood } from '../kit';
import { addScreen, screenMaterial } from '../screens';
import type { Builder } from '../kit';

const BLACK = '#202225';
const DARK = '#4a3526';
const PAPER = '#ede7da';

const tv = (w: number, h: number): Builder => () => {
  const k = new Kit();
  k.box([w * 0.3, h * 0.3, 0.02], [0, h * 0.35, -0.02], metal(BLACK, 0.4));
  k.box([w, h, 0.035], [0, 0, 0.005], matte('#111214', 0.35), 0.006);
  addScreen(k, w - 0.02, h - 0.02, [0, 0.01, 0.024], screenMaterial('tv'));
  // A soundbar hangs under the screen.
  k.box([w * 0.6, 0.07, 0.08], [0, -0.16, 0], matte('#1b1c1f', 0.7), 0.02);
  return k.group;
};

/** A frame with a mount and a picture built by `art`, which draws in front of z = 0.02. */
const framed = (w: number, h: number, frame: string, art: (k: Kit, color: string, iw: number, ih: number, y0: number) => void, mount = 0.06): Builder => (color) => {
  const k = new Kit();
  const fm = frame === 'wood' ? wood(DARK) : frame === 'oak' ? wood('#a87f55') : frame === 'gold' ? metal('#c9a25e', 0.35) : matte(frame, 0.5);
  k.box([w, h, 0.03], [0, 0, 0], fm, 0.004);
  k.box([w - 0.05, h - 0.05, 0.004], [0, 0.025, 0.015], matte(PAPER, 0.9), 0);
  const iw = w - 0.05 - mount * 2;
  const ih = h - 0.05 - mount * 2;
  art(k, color, iw, ih, 0.025 + mount);
  return k.group;
};

const abstractArt = (k: Kit, color: string, iw: number, ih: number, y0: number) => {
  k.box([iw, ih, 0.002], [0, y0, 0.018], matte('#e9e2d4', 0.9), 0);
  k.cyl(iw * 0.28, iw * 0.28, 0.002, [-iw * 0.12, y0 + ih * 0.58, 0.02], matte(color, 0.85), 40, [Math.PI / 2, 0, 0]);
  k.box([iw * 0.5, ih * 0.38, 0.002], [iw * 0.18, y0 + ih * 0.08, 0.021], matte('#2d3a44', 0.85), 0);
  k.box([iw * 0.08, ih * 0.7, 0.002], [-iw * 0.32, y0 + ih * 0.12, 0.022], matte('#c9a25e', 0.6), 0);
};

const landscapeArt = (k: Kit, color: string, iw: number, ih: number, y0: number) => {
  k.box([iw, ih * 0.55, 0.002], [0, y0 + ih * 0.45, 0.018], matte('#bcd0d8', 0.9), 0);
  k.box([iw, ih * 0.45, 0.002], [0, y0, 0.018], matte(color, 0.9), 0);
  k.box([iw * 0.7, ih * 0.18, 0.002], [-iw * 0.12, y0 + ih * 0.38, 0.019], matte('#6d7f8a', 0.9), 0, [0, 0, 0.12]);
  k.cyl(ih * 0.09, ih * 0.09, 0.002, [iw * 0.28, y0 + ih * 0.78, 0.02], matte('#f2d28a', 0.8), 32, [Math.PI / 2, 0, 0]);
};

const portraitArt = (k: Kit, color: string, iw: number, ih: number, y0: number) => {
  k.box([iw, ih, 0.002], [0, y0, 0.018], matte(color, 0.9), 0);
  k.ball(iw * 0.18, [0, y0 + ih * 0.62, 0.019], matte('#d9b8a0', 0.9), [1, 1.2, 0.05]);
  k.box([iw * 0.6, ih * 0.4, 0.002], [0, y0, 0.02], matte('#33302e', 0.9), 0.0);
};

const gallery: Builder = (color) => {
  const k = new Kit();
  const frames: [number, number, number, number, string, (k: Kit, c: string, iw: number, ih: number, y0: number) => void][] = [
    [-0.42, 0.38, 0.5, 0.5, 'wood', abstractArt], [0.2, 0.48, 0.55, 0.42, BLACK, landscapeArt], [-0.5, -0.0, 0.36, 0.32, 'oak', portraitArt],
    [-0.05, 0.0, 0.34, 0.42, BLACK, portraitArt], [0.45, 0.0, 0.42, 0.42, 'gold', abstractArt],
  ];
  for (const [x, y, w, h, f, art] of frames) {
    const g = framed(w, h, f, art, 0.04)(color);
    g.position.set(x, y, 0);
    k.add(g);
  }
  return k.group;
};

const poster: Builder = (color) => {
  const k = new Kit();
  k.box([0.6, 0.85, 0.015], [0, 0, 0], matte(BLACK, 0.5), 0.002);
  k.box([0.57, 0.82, 0.002], [0, 0.015, 0.008], matte(color, 0.85), 0);
  for (let i = 0; i < 3; i++) k.box([0.42 - i * 0.08, 0.035, 0.002], [0, 0.12 + i * 0.06, 0.0095], matte('#f4f1ea', 0.8), 0);
  k.cyl(0.14, 0.14, 0.002, [0, 0.52, 0.0095], matte('#f4f1ea', 0.8), 40, [Math.PI / 2, 0, 0]);
  return k.group;
};

const books = (k: Kit, from: number, to: number, y: number, z: number, seed: number) => {
  const colors = ['#8c3f33', '#2f4a63', '#d6c8a9', '#4d6247', '#b98b3e', '#33302e'];
  let x = from;
  for (let i = seed; x < to; i++) {
    const w = 0.025 + ((i * 7) % 4) * 0.006;
    k.box([w - 0.002, 0.17 + ((i * 5) % 4) * 0.015, 0.15], [x + w / 2, y, z], matte(colors[(i * 5) % colors.length], 0.7), 0.003);
    x += w;
  }
};

const floatingShelf: Builder = (color) => {
  const k = new Kit();
  k.box([1, 0.04, 0.22], [0, 0, 0], wood(color, 0.5), 0.004);
  books(k, -0.45, -0.1, 0.04, 0, 3);
  k.lathe([[0.001, 0], [0.05, 0.005], [0.065, 0.07], [0.04, 0.15], [0.02, 0.2]], [0.08, 0.04, 0], ceramic('#3f5a66'));
  k.lathe([[0.001, 0], [0.06, 0], [0.07, 0.09], [0.065, 0.09]], [0.33, 0.04, 0], ceramic('#e9e4da'));
  k.foliage([0.33, 0.16, 0], [0.09, 0.07, 0.08], 60, 0.025, ['#3f6b35', '#5d8a43'], 17);
  return k.group;
};

const shelfUnit: Builder = (color) => {
  const k = new Kit();
  const m = wood(color, 0.5);
  for (const x of [-0.39, 0.39]) k.box([0.02, 0.9, 0.22], [x, 0, 0], m, 0.003);
  for (const y of [0, 0.3, 0.6, 0.88]) k.box([0.8, 0.02, 0.22], [0, y, 0], m, 0.003);
  books(k, -0.37, 0.05, 0.02, 0, 7);
  books(k, 0.0, 0.36, 0.62, 0, 11);
  k.lathe([[0.001, 0], [0.05, 0.005], [0.06, 0.08], [0.035, 0.16]], [0.2, 0.32, 0], ceramic('#b86a4c'));
  k.foliage([-0.2, 0.45, 0], [0.12, 0.08, 0.08], 70, 0.025, ['#3f6b35', '#5d8a43'], 23);
  k.lathe([[0.001, 0], [0.08, 0], [0.09, 0.1], [0.085, 0.1]], [-0.2, 0.32, 0], ceramic('#e9e4da'));
  return k.group;
};

const clock: Builder = (color) => {
  const k = new Kit();
  const rot: [number, number, number] = [Math.PI / 2, 0, 0];
  k.cyl(0.2, 0.2, 0.04, [0, 0.2, -0.02], metal(color, 0.4), 48, rot);
  k.cyl(0.185, 0.185, 0.004, [0, 0.2, 0.002], matte('#f4f1ea', 0.8), 48, rot);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.box([0.008, i % 3 ? 0.02 : 0.035, 0.002], [Math.sin(a) * 0.16, 0.2 + Math.cos(a) * 0.16 - 0.01, 0.006], matte(BLACK), 0, [0, 0, -a]);
  }
  k.box([0.012, 0.1, 0.003], [0, 0.2, 0.009], matte(BLACK), 0, [0, 0, -0.9]);
  k.box([0.008, 0.14, 0.003], [0, 0.2, 0.012], matte(BLACK), 0, [0, 0, 2.6]);
  return k.group;
};

const coatHooks: Builder = (color) => {
  const k = new Kit();
  k.box([0.8, 0.12, 0.025], [0, 0.1, -0.045], wood(color, 0.6), 0.006);
  for (let i = 0; i < 4; i++) {
    const x = -0.3 + i * 0.2;
    k.rod([x, 0.16, -0.03], [x, 0.18, 0.04], 0.008, metal(BLACK, 0.4)).ball(0.012, [x, 0.185, 0.045], metal(BLACK, 0.4));
  }
  // A coat and a bag hang on two of the hooks.
  k.box([0.42, 0.75, 0.09], [-0.2, -0.6, 0.0], fabric('#3d4b63'), 0.04);
  k.box([0.26, 0.3, 0.08], [0.3, -0.2, 0.0], fabric('#b98d6a'), 0.03);
  return k.group;
};

const towelRail: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.3);
  for (const x of [-0.28, 0.28]) k.box([0.03, 0.5, 0.03], [x, 0, 0], m, 0.01);
  for (let i = 0; i < 7; i++) k.rod([-0.28, 0.04 + i * 0.07, 0], [0.28, 0.04 + i * 0.07, 0], 0.01, m);
  k.box([0.42, 0.34, 0.04], [0, 0.08, 0.03], fabric('#e8e2d6'), 0.015);
  return k.group;
};

const mirrorCabinet: Builder = (color) => {
  const k = new Kit();
  k.box([0.6, 0.7, 0.13], [0, 0, -0.01], painted(color, 0.4), 0.006);
  for (const x of [-0.149, 0.149]) k.box([0.296, 0.68, 0.006], [x, 0.01, 0.058], mirrorGlass(), 0);
  k.box([0.5, 0.03, 0.02], [0, -0.035, 0.05], glow('#fff4e0', 1.2), 0.004);
  return k.group;
};

const roundMirror: Builder = (color) => {
  const k = new Kit();
  const rot: [number, number, number] = [Math.PI / 2, 0, 0];
  k.cyl(0.35, 0.35, 0.025, [0, 0.35, -0.012], metal(color, 0.35), 64, rot);
  k.cyl(0.33, 0.33, 0.004, [0, 0.35, 0.002], mirrorGlass(), 64, rot);
  return k.group;
};

const wallPlanter: Builder = (color) => {
  const k = new Kit();
  k.box([0.22, 0.16, 0.14], [0, 0.06, 0], ceramic(color), 0.03);
  k.foliage([0, 0.24, 0.02], [0.14, 0.1, 0.08], 120, 0.028, ['#3f6b35', '#5d8a43'], 29);
  // Trailing stems.
  for (const [x, len] of [[-0.08, 0.35], [0.02, 0.5], [0.09, 0.28]] as const) k.foliage([x, 0.1 - len / 2, 0.08], [0.03, len / 2, 0.03], 40, 0.022, ['#4a7a3a', '#6b9a4c'], 31 + len * 10);
  return k.group;
};

const potRail: Builder = (color) => {
  const k = new Kit();
  const m = metal(color, 0.35);
  k.rod([-0.5, 0.3, 0.06], [0.5, 0.3, 0.06], 0.009, m);
  for (const x of [-0.5, 0.5]) k.rod([x, 0.3, -0.04], [x, 0.3, 0.06], 0.012, m);
  const tools: [number, number][] = [[-0.36, 0.22], [-0.18, 0.28], [0.0, 0.2], [0.2, 0.25], [0.38, 0.18]];
  tools.forEach(([x, len], i) => {
    k.rod([x, 0.3, 0.06], [x, 0.3 - len, 0.06], 0.005, metal('#c8cbce', 0.3));
    if (i % 2) k.cyl(0.055, 0.05, 0.03, [x, 0.3 - len - 0.03, 0.06], metal('#c8cbce', 0.3), 24, [Math.PI / 2, 0, 0]);
    else k.box([0.05, 0.07, 0.006], [x, 0.3 - len - 0.07, 0.06], wood('#a87f55'), 0.003);
  });
  return k.group;
};

export const wallBuilders = {
  tvWall: tv(1.45, 0.84), tvWallLarge: tv(1.9, 1.1),
  artAbstract: framed(1, 1, 'oak', abstractArt, 0.1), artLandscape: framed(1.5, 0.75, BLACK, landscapeArt), artPortrait: framed(0.6, 0.85, 'gold', portraitArt),
  gallery, poster, floatingShelf, shelfUnit, clock, coatHooks, towelRail, mirrorCabinet, roundMirror, wallPlanter, potRail,
};
