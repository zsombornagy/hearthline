/** Tileable procedural PBR textures, used when no downloaded asset is present. */
export type RGB = [number, number, number];
export interface Texel {
  c: RGB;
  /** Height 0–1, turned into a normal map. */
  h: number;
  /** Roughness multiplier 0–1. */
  r: number;
}
export type Pattern = (u: number, v: number) => Texel;

const hash = (x: number, y: number, s = 0) => {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const mod = (a: number, n: number) => ((a % n) + n) % n;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise that repeats every `px` × `py` cells across the unit square. */
function noise(u: number, v: number, px: number, py = px, seed = 0) {
  const x = u * px;
  const y = v * py;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = smooth(x - i);
  const fy = smooth(y - j);
  const g = (a: number, b: number) => hash(mod(a, px), mod(b, py), seed);
  return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
}
const fbm = (u: number, v: number, p: number, seed = 0) =>
  noise(u, v, p, p, seed) * 0.55 + noise(u, v, p * 2, p * 2, seed + 1) * 0.3 + noise(u, v, p * 4, p * 4, seed + 2) * 0.15;

export const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function wood(u: number, v: number, base: RGB, seed: number): { c: RGB; g: number } {
  const warp = noise(u, v, 3, 6, seed) * 2.5;
  const rings = Math.abs(Math.sin((v * 38 + warp * 3) * Math.PI));
  const fine = noise(u, v, 8, 160, seed + 4);
  return { c: shade(base, 0.86 + rings * 0.1 + fine * 0.16), g: fine };
}

/** Seamless grain for furniture. */
export const grain = (): Pattern => (u, v) => {
  const w = wood(u, v, [214, 205, 192], 29);
  return { c: w.c, h: 0.5 + w.g * 0.1, r: 0.8 };
};

export const planks = (color: string, rows = 8): Pattern => {
  const base = hex(color);
  return (u, v) => {
    const row = Math.floor(v * rows);
    const shifted = u + hash(row, 7);
    const board = mod(Math.floor(shifted * 2), 2);
    const tone = 0.84 + hash(row, board, 3) * 0.3;
    const w = wood(u + hash(row, board) * 0.5, v, base, 11);
    const gap = Math.min(mod(v * rows, 1), 1 - mod(v * rows, 1)) < 0.015 || mod(shifted * 2, 1) < 0.004;
    return { c: shade(w.c, gap ? 0.55 : tone), h: gap ? 0 : 0.6 + w.g * 0.08, r: gap ? 1 : 0.75 + w.g * 0.2 };
  };
};

export const parquet = (color: string): Pattern => {
  const base = hex(color);
  return (u, v) => {
    const n = 4;
    const i = Math.floor(u * n);
    const j = Math.floor(v * n);
    const turn = (i + j) % 2 === 0;
    const a = mod(u * n, 1);
    const b = mod(v * n, 1);
    const across = (turn ? b : a) * 4;
    const slat = Math.floor(across);
    const w = wood(turn ? u : v, turn ? v : u, base, 23);
    const gap = Math.min(a, 1 - a, b, 1 - b) < 0.012 || mod(across, 1) < 0.03;
    return { c: shade(w.c, gap ? 0.6 : 0.85 + hash(i * 4 + slat, j) * 0.3), h: gap ? 0 : 0.6, r: gap ? 1 : 0.75 };
  };
};

export const tiles = (color: string, grout: string, nx: number, ny = nx, vary = 0.08, gap = 0.012): Pattern => {
  const base = hex(color);
  const g = hex(grout);
  return (u, v) => {
    const i = Math.floor(u * nx);
    const j = Math.floor(v * ny);
    const a = mod(u * nx, 1);
    const b = mod(v * ny, 1);
    const edge = Math.min(a / nx, (1 - a) / nx, b / ny, (1 - b) / ny);
    if (edge < gap / 2) return { c: shade(g, 0.95 + noise(u, v, 128) * 0.1), h: 0.2, r: 1 };
    const k = 1 - vary / 2 + hash(i, j) * vary + (fbm(u, v, 12) - 0.5) * 0.08;
    return { c: shade(base, k), h: 0.7, r: 0.45 };
  };
};

export const marble = (color: string, vein: string): Pattern => {
  const base = hex(color);
  const dark = hex(vein);
  const grid = tiles(color, '#b9b5ad', 2, 2, 0.02, 0.003);
  return (u, v) => {
    const w = fbm(u, v, 4, 31);
    const line = Math.pow(1 - Math.abs(Math.sin((u * 2 + v + w * 3.2) * Math.PI * 2)), 9);
    const g = grid(u, v);
    return { c: g.r === 1 ? g.c : mix(shade(base, 0.96 + fbm(u, v, 16) * 0.08), dark, line * 0.75), h: g.h, r: 0.22 };
  };
};

/**
 * A marble slab for worktops: no tile joints, soft grey clouds along a main
 * drift of veins, and finer threads crossing it.
 */
export const marbleSlab = (color: string, vein: string): Pattern => {
  const base = hex(color);
  const dark = hex(vein);
  // Veins are bands of a sine running across the slab, pushed about by smooth
  // noise, so they wander without folding back into loops. Whole numbers of
  // waves along each axis keep the slab seamless.
  const band = (u: number, v: number, a: number, b: number, warp: number, seed: number, sharp: number) =>
    Math.pow(1 - Math.abs(Math.sin(Math.PI * (u * a + v * b + fbm(u, v, 2, seed) * warp))), sharp);
  return (u, v) => {
    const cloud = band(u, v, 1, 2, 0.7, 111, 5) * (0.4 + fbm(u, v, 4, 141) * 0.6);
    const vein = band(u, v, 1, 2, 0.7, 111, 70) * (0.3 + fbm(u, v, 2, 151) * 0.7);
    const thread = band(u, v, 3, -1, 0.5, 121, 160) * fbm(u, v, 3, 161);
    const mist = fbm(u, v, 6, 131);
    const c = mix(shade(base, 0.95 + mist * 0.06), dark, Math.min(1, cloud * 0.22 + vein * 0.75 + thread * 0.5));
    return { c, h: 0.5 - vein * 0.04, r: 0.2 + vein * 0.1 };
  };
};

export const speckle = (color: string, amount: number, freq: number, bump = 0.4, rough = 0.95): Pattern => {
  const base = hex(color);
  return (u, v) => {
    const n = fbm(u, v, freq, 41);
    const big = fbm(u, v, 5, 47);
    return { c: shade(base, 1 + (n - 0.5) * amount + (big - 0.5) * amount * 0.6), h: 0.5 + (n - 0.5) * bump, r: rough };
  };
};

export const brick = (color: string, mortar: string): Pattern => {
  const base = hex(color);
  const m = hex(mortar);
  return (u, v) => {
    const rows = 12;
    const row = Math.floor(v * rows);
    const x = u * 4 + (row % 2) * 0.5;
    const i = mod(Math.floor(x), 4);
    const a = mod(x, 1);
    const b = mod(v * rows, 1);
    const n = fbm(u, v, 48, 5);
    if (a < 0.035 || b < 0.11) return { c: shade(m, 0.9 + n * 0.2), h: 0.15 + n * 0.1, r: 1 };
    return { c: shade(base, 0.75 + hash(i, row) * 0.35 + (n - 0.5) * 0.3), h: 0.65 + n * 0.2, r: 0.9 };
  };
};

export const boards = (color: string, count: number): Pattern => {
  const base = hex(color);
  return (u, v) => {
    const b = mod(v * count, 1);
    const n = noise(u, v, 10, 120, 9);
    return { c: shade(base, b < 0.06 ? 0.6 : 0.93 + n * 0.1 + b * 0.04), h: b < 0.06 ? 0 : 0.3 + (1 - b) * 0.6, r: 0.8 };
  };
};

export const shingles = (color: string, rows = 10, cols = 8, round = false): Pattern => {
  const base = hex(color);
  return (u, v) => {
    // v runs down the slope.
    const row = Math.floor(v * rows);
    const x = u * cols + (row % 2) * 0.5;
    const i = mod(Math.floor(x), cols);
    const a = mod(x, 1);
    const b = mod(v * rows, 1);
    const curve = round ? Math.sin(a * Math.PI) : 1;
    const gap = a < 0.03 || b > 0.93;
    const n = fbm(u, v, 40, 13);
    return { c: shade(base, (gap ? 0.5 : 0.8 + hash(i, row) * 0.35) + (n - 0.5) * 0.25), h: gap ? 0.1 : (0.3 + b * 0.6) * (0.5 + curve * 0.5), r: 0.8 };
  };
};

/** Square tiles in two alternating colours. */
export const checker = (a: string, b: string, n: number, grout: string): Pattern => {
  const c1 = hex(a);
  const c2 = hex(b);
  const g = hex(grout);
  return (u, v) => {
    const i = Math.floor(u * n);
    const j = Math.floor(v * n);
    const x = mod(u * n, 1);
    const y = mod(v * n, 1);
    if (Math.min(x, 1 - x, y, 1 - y) < 0.02) return { c: g, h: 0.2, r: 1 };
    const k = 0.96 + hash(i, j, 3) * 0.06 + (fbm(u, v, 16, 5) - 0.5) * 0.05;
    return { c: shade((i + j) % 2 ? c1 : c2, k), h: 0.7, r: 0.4 };
  };
};

/** Wallpaper stripes, with a faint paper texture. */
export const stripes = (a: string, b: string, n: number, ratio = 0.5): Pattern => {
  const c1 = hex(a);
  const c2 = hex(b);
  return (u, v) => {
    const x = mod(u * n, 1);
    const p = noise(u, v, 96, 96, 81);
    return { c: shade(x < ratio ? c1 : c2, 0.97 + p * 0.05), h: 0.5 + p * 0.1, r: 0.9 };
  };
};

/** Pale cement with scattered chips of stone. */
export const terrazzo = (base: string, chips: string[]): Pattern => {
  const b = hex(base);
  const cs = chips.map(hex);
  return (u, v) => {
    const cell = 22;
    const i = Math.floor(u * cell);
    const j = Math.floor(v * cell);
    // One chip per cell, at a random spot and size.
    for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const ci = i + di;
      const cj = j + dj;
      const cx = (ci + hash(mod(ci, cell), mod(cj, cell), 1)) / cell;
      const cy = (cj + hash(mod(ci, cell), mod(cj, cell), 2)) / cell;
      const r = (0.15 + hash(mod(ci, cell), mod(cj, cell), 3) * 0.3) / cell;
      if (Math.hypot(u - cx, (v - cy) * 1.3) < r) return { c: cs[Math.floor(hash(mod(ci, cell), mod(cj, cell), 4) * cs.length)], h: 0.55, r: 0.3 };
    }
    return { c: shade(b, 0.97 + fbm(u, v, 64, 9) * 0.06), h: 0.5, r: 0.4 };
  };
};

export const grass = (): Pattern => (u, v) => {
  const blade = noise(u, v, 180, 90, 3);
  const clump = fbm(u, v, 9, 8);
  const c = mix(hex('#34491c'), hex('#7d9440'), blade * 0.65 + clump * 0.35);
  return { c: mix(c, hex('#8a8248'), Math.max(0, fbm(u, v, 3, 19) - 0.62) * 1.6), h: blade, r: 1 };
};

export const pebbles = (a: string, b: string, freq: number): Pattern => {
  const c1 = hex(a);
  const c2 = hex(b);
  return (u, v) => {
    const n = noise(u, v, freq, freq, 61);
    const m = fbm(u, v, freq * 2, 67);
    return { c: mix(c1, c2, smooth(n) * 0.7 + m * 0.3), h: n * 0.8 + m * 0.2, r: 0.95 };
  };
};

export const weave = (): Pattern => (u, v) => {
  const t = Math.sin(u * Math.PI * 2 * 64) * Math.sin(v * Math.PI * 2 * 64);
  const n = noise(u, v, 128, 128, 71);
  const k = 225 + t * 14 + n * 22;
  return { c: [k, k, k], h: 0.5 + t * 0.4 + n * 0.1, r: 0.95 };
};

/**
 * Painted wood or metal: an almost white base for the colour to tint, a faint
 * orange-peel bump and slightly uneven sheen, so a painted cabinet reads as
 * painted rather than as flat colour.
 */
export const paintFinish = (): Pattern => (u, v) => {
  const peel = noise(u, v, 96, 96, 81);
  const patch = fbm(u, v, 6, 83);
  const k = 244 + patch * 11;
  return { c: [k, k, k], h: 0.5 + peel * 0.12, r: 0.86 + patch * 0.14 };
};

/** Brushed metal: fine scratches running one way, in the bump and the sheen. */
export const brushed = (): Pattern => (u, v) => {
  const lines = noise(u, v, 2, 220, 91) * 0.6 + noise(u, v, 4, 560, 93) * 0.4;
  const k = 236 + lines * 19;
  return { c: [k, k, k], h: 0.5 + lines * 0.15, r: 0.72 + lines * 0.28 };
};

/** Rug pile: dense tufts, deeper and softer than upholstery weave. */
export const pile = (): Pattern => (u, v) => {
  const tufts = noise(u, v, 160, 160, 101);
  const clumps = fbm(u, v, 24, 103);
  const k = 214 + tufts * 26 + clumps * 15;
  return { c: [k, k, k], h: tufts * 0.7 + clumps * 0.3, r: 1 };
};

/** Leather: small uneven creases with a soft sheen. */
export const leather = (): Pattern => (u, v) => {
  const a = Math.abs(noise(u, v, 48, 48, 111) - 0.5) * 2;
  const b = Math.abs(noise(u, v, 96, 96, 113) - 0.5) * 2;
  const crease = Math.min(1, Math.min(a, b) * 5);
  const k = 206 + crease * 30 + fbm(u, v, 6, 117) * 19;
  return { c: [k, k, k], h: crease * 0.5, r: 0.8 + (1 - crease) * 0.2 };
};

/** Woven cane: strands going over and under each other. */
export const wicker = (n = 12): Pattern => (u, v) => {
  const x = u * n;
  const y = v * n;
  const over = (Math.floor(x) + Math.floor(y)) % 2 === 0;
  const across = over ? mod(y, 1) : mod(x, 1);
  const along = over ? mod(x, 1) : mod(y, 1);
  const round = Math.sin(across * Math.PI) ** 0.6 * (0.6 + 0.4 * Math.sin(along * Math.PI));
  const k = 120 + round * 125 + (noise(u, v, 90, 90, 121) - 0.5) * 20;
  return { c: [k, k, k], h: round, r: 0.9 };
};

/** A cloth print in a paler and a deeper tone of one colour; `inside` says where the deeper one goes. */
const print = (inside: (u: number, v: number) => boolean): Pattern => {
  const cloth = weave();
  return (u, v) => {
    const t = cloth(u, v);
    return inside(u, v) ? { ...t, c: shade(t.c, 0.42) } : t;
  };
};
export const clothStripes = (n = 4) => print((u) => mod(u * n, 1) < 0.5);
export const clothChecks = (n = 4) => print((u, v) => mod(u * n, 1) < 0.5 !== mod(v * n, 1) < 0.5);
/** Offset dots, so they fall in diagonal rows. */
const spots = (u: number, v: number, n: number) => {
  const row = Math.floor(v * n * 2);
  return { x: mod(u * n + (row % 2) * 0.5, 1) - 0.5, y: (mod(v * n * 2, 1) - 0.5) * 0.5 };
};
export const clothDots = (n = 3) => print((u, v) => {
  const p = spots(u, v, n);
  return Math.hypot(p.x, p.y) < 0.15;
});
export const clothStars = (n = 2) => print((u, v) => {
  const p = spots(u, v, n);
  const wedge = (Math.PI * 2) / 5;
  const a = Math.abs(mod(Math.atan2(p.x, p.y) + wedge / 2, wedge) - wedge / 2);
  // A point at a = 0, an inner corner at a = wedge / 2.
  const [tip, dip] = [0.21, 0.085];
  const edge = (tip * dip * Math.sin(wedge / 2)) / (tip * Math.sin(a) + dip * Math.sin(wedge / 2 - a));
  return Math.hypot(p.x, p.y) < edge;
});

export interface Maps {
  color: HTMLCanvasElement;
  normal: HTMLCanvasElement;
  rough: HTMLCanvasElement;
}

export function renderMaps(pattern: Pattern, size = 512, strength = 2.2): Maps {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    return { c, ctx, img: ctx.createImageData(size, size) };
  };
  const color = make();
  const normal = make();
  const rough = make();
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const t = pattern(x / size, y / size);
      const k = y * size + x;
      heights[k] = t.h;
      color.img.data.set([t.c[0], t.c[1], t.c[2], 255], k * 4);
      const r = t.r * 255;
      rough.img.data.set([r, r, r, 255], k * 4);
    }
  }
  const at = (x: number, y: number) => heights[mod(y, size) * size + mod(x, size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      normal.img.data.set([(dx / l / 2 + 0.5) * 255, (dy / l / 2 + 0.5) * 255, (1 / l / 2 + 0.5) * 255, 255], (y * size + x) * 4);
    }
  }
  for (const m of [color, normal, rough]) m.ctx.putImageData(m.img, 0, 0);
  return { color: color.c, normal: normal.c, rough: rough.c };
}
