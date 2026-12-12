/**
 * The surroundings a house can stand in: the shape of the land beyond the
 * plot, what covers it, where there is water and what grows there. All of it
 * is worked out from the position alone, so nothing but the name is saved.
 * Positions are in metres from the plot's centre and heights from its zero;
 * `d` is the distance from the plot's edge.
 */
import type { Vec2 } from './types';

const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
const ease = (t: number) => t * t * (3 - 2 * t);
/** 0 at `from`, 1 at `to`, smooth between. */
export const ramp = (from: number, to: number, x: number) => ease(Math.min(1, Math.max(0, (x - from) / (to - from))));

/** Smooth value noise between −1 and 1. */
function valueNoise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ease(x - i);
  const v = ease(y - j);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Rolling ground: broad hills with smaller bumps on them, between −1 and 1. */
export const hills = (p: Vec2) => valueNoise(p.x / 28, p.y / 28) * 0.75 + valueNoise(p.x / 9 + 17, p.y / 9 - 5) * 0.25;

export type SceneryKind = 'conifer' | 'snowConifer' | 'tree' | 'palm' | 'deadTree' | 'bush' | 'cactus' | 'rock' | 'reeds' | 'wheat' | 'grass' | 'flowers';

/** One kind of thing spread over the land. */
export interface Growth {
  kind: SceneryKind;
  count: number;
  /** Distance from the plot's edge. */
  from: number;
  to: number;
  size: [number, number];
  /** Only at heights in this range, measured from the water's surface (or the plot's zero). */
  height?: [number, number];
  /** Grows in groups, with clearings between them. */
  groups?: boolean;
}

export interface Place {
  id: string;
  name: string;
  /** For its button: ground, then what stands on it. */
  css: string;
  /** Height of the land, 0 along the plot's edge. */
  height: (p: Vec2, d: number) => number;
  /** Ground colours; `cover` mixes two of them and says how much they hide the grass. */
  tones: string[];
  cover: (p: Vec2, h: number) => { a: number; b: number; mix: number; amount: number };
  /** Water: its surface, and the rectangle it can be seen in (min x, min y, max x, max y). `open` water reaches the horizon. */
  water?: { level: number; color: string; area: [number, number, number, number]; open?: boolean };
  /** 1 in and right by water whose shape the plot must not disturb, 0 on dry land. */
  wet?: (p: Vec2) => number;
  growth: Growth[];
  /** Covers the lawn inside the plot too, as snow does. */
  lawn?: string;
  /** Longest side of the land's triangles far out, in metres; 12 unless it is steep. */
  step?: number;
  /** Where the haze starts and ends. */
  haze?: [number, number];
}

/** Hills that come in over the first 20 m, `h` high. */
const rolling = (h: number) => (p: Vec2, d: number) => hills(p) * h * ramp(0, 20, d);
/** The same, never below the plot's zero, for land next to water. */
const raised = (h: number) => (p: Vec2, d: number) => (hills(p) * 0.5 + 0.5) * h * ramp(0, 20, d);
const one = (a: number, amount: number) => ({ a, b: a, mix: 0, amount });
const patches = (p: Vec2, size = 11) => valueNoise(p.x / size + 40, p.y / size) * 0.5 + 0.5;

/** The water's edge lies this far below the plot. */
const SHORE = -0.6;
/** Height of ground running down into water: `s` is metres past the shoreline, negative on land. */
const bank = (land: number, s: number, slope: number, drop: number, reach: number) =>
  s > 0 ? SHORE - drop * ramp(0, reach, s) - 0.03 * Math.min(s, 1) : land * (1 - ramp(-slope, 0, s)) + SHORE * ramp(-slope, 0, s);

// All water lies behind the house as a new house is first seen.
const coast = (p: Vec2) => -54 + valueNoise(p.x / 34, 3) * 7 - p.y;
const river = (p: Vec2) => 7.5 - Math.abs(p.y + 56 - 8 * Math.sin(p.x / 38) - 3 * Math.sin(p.x / 17 + 1));
const lake = (p: Vec2) => (1 - Math.hypot((p.x - 6) / 58, (p.y + 82) / 38) + valueNoise(p.x / 20, p.y / 20) * 0.09) * 38;

/** Sand or mud by the water, grass further up. */
const shoreCover = (s: (p: Vec2) => number, reach: number) => (p: Vec2) => ({ a: 0, b: 1, mix: ramp(-1.5, 0.5, s(p)), amount: ramp(-reach, -reach / 3, s(p)) });

export const PLACES: Place[] = [
  {
    id: 'hills', name: 'Green hills', css: 'linear-gradient(#a9c4dc 45%, #6f8a3c 46%)',
    height: rolling(1.6), tones: ['#6f8a3c'], cover: () => one(0, 0), growth: [],
  },
  {
    id: 'meadow', name: 'Meadow', css: 'radial-gradient(#f0d34a 18%, transparent 22%) 0 0 / 9px 9px, radial-gradient(#e8e4f0 18%, transparent 22%) 4px 5px / 11px 11px, #6f9a3c',
    height: rolling(2), tones: ['#5d7a2c', '#93913f'],
    cover: (p) => ({ a: 0, b: 1, mix: patches(p), amount: 0.55 }),
    growth: [
      { kind: 'flowers', count: 1900, from: 0.8, to: 45, size: [0.7, 1.3], groups: true },
      { kind: 'grass', count: 1300, from: 0.5, to: 40, size: [0.7, 1.4] },
      { kind: 'tree', count: 45, from: 14, to: 190, size: [0.8, 1.4], groups: true },
      { kind: 'bush', count: 40, from: 10, to: 110, size: [0.7, 1.4], groups: true },
    ],
  },
  {
    id: 'forest', name: 'Forest', css: 'linear-gradient(60deg, #2f4a2a 25%, transparent 26%) 0 0 / 12px 20px, linear-gradient(-60deg, #2f4a2a 25%, transparent 26%) 0 0 / 12px 20px, #4b6335',
    height: rolling(2.4), tones: ['#4a4426', '#3f5426'],
    cover: (p) => ({ a: 0, b: 1, mix: patches(p, 7), amount: 0.8 }),
    growth: [
      { kind: 'conifer', count: 650, from: 6, to: 170, size: [0.7, 1.35] },
      { kind: 'tree', count: 130, from: 6, to: 90, size: [0.8, 1.4] },
      { kind: 'bush', count: 140, from: 3, to: 45, size: [0.5, 1.1] },
      { kind: 'grass', count: 400, from: 1, to: 25, size: [0.6, 1.2] },
      { kind: 'rock', count: 40, from: 5, to: 60, size: [0.4, 1.2] },
    ],
  },
  {
    id: 'mountains', name: 'Mountains', css: 'linear-gradient(135deg, transparent 50%, #77787c 51%) 0 0 / 22px 30px, linear-gradient(-135deg, #a9c4dc 50%, #8d8f94 51%) 0 0 / 22px 30px',
    height: (p, d) => {
      const r = Math.hypot(p.x, p.y);
      // The first ridge starts well clear of where the camera can go.
      const up = ramp(95, 235, r);
      const ridge = 1 - Math.abs(valueNoise(p.x / 62 + 9, p.y / 62 + 4));
      const crag = 1 - Math.abs(valueNoise(p.x / 25 + 3, p.y / 25 - 8));
      return rolling(2)(p, d) + up * (ridge ** 3 * 44 + crag * crag * ridge * 15 + 2);
    },
    tones: ['#4c5a2a', '#55524e', '#ccd4dc'],
    cover: (p, h) => {
      const line = h + valueNoise(p.x / 14, p.y / 14) * 6;
      return line < 30 ? { a: 0, b: 1, mix: ramp(9, 19, line), amount: ramp(3, 11, line) } : { a: 1, b: 2, mix: ramp(31, 38, line), amount: 1 };
    },
    growth: [
      { kind: 'conifer', count: 420, from: 22, to: 175, size: [0.7, 1.4], height: [-5, 20], groups: true },
      { kind: 'rock', count: 90, from: 8, to: 150, size: [0.6, 3] },
      { kind: 'grass', count: 500, from: 1, to: 30, size: [0.6, 1.1] },
    ],
    step: 6,
    haze: [130, 480],
  },
  {
    id: 'beach', name: 'Beach', css: 'linear-gradient(#a9c4dc 25%, #2f86a6 26% 58%, #f4f1e4 60% 64%, #e0c997 65%)',
    height: (p, d) => bank(raised(1.8)(p, d), coast(p), 20, 5, 45),
    wet: (p) => ramp(-12, -2, coast(p)),
    tones: ['#cdb27c', '#a88f60'],
    cover: (p) => ({ a: 0, b: 1, mix: ramp(-2.5, 0, coast(p)), amount: 1 }),
    water: { level: SHORE, color: '#2c8aa6', area: [-1500, -1500, 1500, -42], open: true },
    growth: [
      { kind: 'palm', count: 90, from: 5, to: 90, size: [0.8, 1.3], height: [0.5, 9], groups: true },
      { kind: 'grass', count: 500, from: 2, to: 50, size: [0.6, 1.2], height: [0.55, 9], groups: true },
      { kind: 'rock', count: 45, from: 6, to: 90, size: [0.4, 1.8] },
    ],
    haze: [140, 700],
  },
  {
    id: 'lakeside', name: 'Lakeside', css: 'radial-gradient(ellipse at 50% 45%, #3c7d99 45%, #a99a6c 48% 52%, #6f8a3c 55%)',
    height: (p, d) => bank(raised(2.2)(p, d), lake(p), 10, 3.5, 14),
    wet: (p) => ramp(-9, -2, lake(p)),
    tones: ['#8f8258', '#5d5440'], cover: shoreCover(lake, 4),
    water: { level: SHORE, color: '#2f7390', area: [-75, -132, 87, -36] },
    growth: [
      { kind: 'conifer', count: 260, from: 12, to: 170, size: [0.7, 1.3], height: [0.5, 9], groups: true },
      { kind: 'tree', count: 90, from: 8, to: 130, size: [0.8, 1.4], height: [0.5, 9], groups: true },
      { kind: 'reeds', count: 420, from: 4, to: 100, size: [0.7, 1.3], height: [-0.5, 0.15], groups: true },
      { kind: 'grass', count: 500, from: 1, to: 35, size: [0.6, 1.2], height: [0.3, 9] },
      { kind: 'rock', count: 50, from: 6, to: 100, size: [0.4, 1.5] },
    ],
  },
  {
    id: 'riverside', name: 'Riverside', css: 'linear-gradient(115deg, #6f8a3c 34%, #a99a6c 35% 38%, #3f8aa0 39% 61%, #a99a6c 62% 65%, #6f8a3c 66%)',
    height: (p, d) => bank(raised(2)(p, d), river(p), 7, 1.8, 5),
    wet: (p) => ramp(-6, -1, river(p)),
    tones: ['#8f8258', '#5d5440'], cover: shoreCover(river, 3),
    water: { level: SHORE, color: '#3d8298', area: [-320, -80, 320, -33] },
    growth: [
      { kind: 'tree', count: 130, from: 7, to: 160, size: [0.8, 1.5], height: [0.5, 9], groups: true },
      { kind: 'reeds', count: 480, from: 3, to: 110, size: [0.7, 1.2], height: [-0.5, 0.15], groups: true },
      { kind: 'bush', count: 90, from: 5, to: 100, size: [0.6, 1.2], height: [0.4, 9] },
      { kind: 'grass', count: 700, from: 1, to: 40, size: [0.6, 1.2], height: [0.3, 9] },
      { kind: 'rock', count: 110, from: 4, to: 120, size: [0.4, 1.3], height: [-0.8, 0.5] },
    ],
  },
  {
    id: 'wheat', name: 'Wheat field', css: 'repeating-linear-gradient(86deg, #d9b24e 0 3px, #b98d34 4px 6px)',
    height: rolling(1.1), tones: ['#b08c3c', '#96742f'],
    cover: (p) => ({ a: 0, b: 1, mix: patches(p), amount: 1 }),
    growth: [
      { kind: 'wheat', count: 4200, from: 2.5, to: 36, size: [0.85, 1.15] },
      { kind: 'tree', count: 26, from: 60, to: 210, size: [0.9, 1.5], groups: true },
      { kind: 'grass', count: 500, from: 0.2, to: 2.4, size: [0.5, 0.9] },
    ],
  },
  {
    id: 'swamp', name: 'Swamp', css: 'radial-gradient(ellipse, #3d4a37 40%, transparent 44%) 0 0 / 22px 14px, #66693c',
    height: (p, d) => {
      const n = valueNoise(p.x / 13 + 5, p.y / 13) * 0.75 + valueNoise(p.x / 5, p.y / 5 + 8) * 0.25;
      return (n * 0.85 - 0.25) * ramp(2, 14, d);
    },
    tones: ['#4c4a28', '#2e2c1c'],
    cover: (_, h) => ({ a: 0, b: 1, mix: 1 - ramp(-0.4, 0, h), amount: 0.85 }),
    water: { level: -0.28, color: '#39432c', area: [-320, -320, 320, 320] },
    growth: [
      { kind: 'deadTree', count: 130, from: 5, to: 110, size: [0.7, 1.4] },
      { kind: 'tree', count: 90, from: 12, to: 150, size: [0.7, 1.2], height: [0.1, 9], groups: true },
      { kind: 'reeds', count: 1100, from: 3, to: 75, size: [0.7, 1.4], height: [-0.35, 0.3] },
      { kind: 'grass', count: 500, from: 1, to: 40, size: [0.7, 1.4], height: [0.1, 9] },
    ],
    haze: [35, 230],
  },
  {
    id: 'desert', name: 'Desert', css: 'linear-gradient(168deg, #a9c4dc 35%, #dcb372 36% 62%, #c2935a 63%)',
    height: (p, d) => {
      const dune = 1 - Math.abs(valueNoise(p.x / 48 + p.y / 130, p.y / 30));
      return rolling(0.8)(p, d) + ramp(8, 70, d) * dune * dune * 9;
    },
    tones: ['#c79a5c', '#a87845'],
    cover: (p) => ({ a: 0, b: 1, mix: patches(p, 26), amount: 1 }),
    growth: [
      { kind: 'cactus', count: 90, from: 5, to: 120, size: [0.7, 1.4] },
      { kind: 'rock', count: 110, from: 4, to: 140, size: [0.4, 2.4], groups: true },
      { kind: 'grass', count: 160, from: 2, to: 50, size: [0.5, 0.9] },
    ],
    haze: [110, 380],
  },
  {
    id: 'snow', name: 'Snow', css: 'radial-gradient(#fff 22%, transparent 26%) 0 0 / 9px 9px, linear-gradient(#9db2c6 40%, #e9eef4 60%)',
    height: rolling(3), tones: ['#b4bfcc', '#9dabbc'],
    cover: (p) => ({ a: 0, b: 1, mix: patches(p, 16), amount: 1 }),
    growth: [
      { kind: 'snowConifer', count: 420, from: 8, to: 180, size: [0.7, 1.4], groups: true },
      { kind: 'deadTree', count: 40, from: 8, to: 90, size: [0.7, 1.2] },
      { kind: 'rock', count: 30, from: 6, to: 90, size: [0.5, 1.6] },
    ],
    lawn: '#b4bfcc',
  },
];

const byId = new Map(PLACES.map((p) => [p.id, p]));
/** The surroundings of a house; houses saved without any, or with ones this version does not know, get the green hills. */
export const placeOf = (id?: string) => byId.get(id ?? '') ?? PLACES[0];

export interface Grown {
  x: number;
  y: number;
  size: number;
  turn: number;
  /** Lighter or darker than the others, around 1. */
  shade: number;
}

/**
 * Where everything grows: the same every time, outside a plot of `half` its
 * size, thickest near the plot. The order is random, so leaving out the end
 * of the list thins it evenly.
 */
export function grow(place: Place, g: Growth, half: number): Grown[] {
  let seed = [...(place.id + g.kind)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 233280, 7);
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const out: Grown[] = [];
  const level = place.water?.level ?? 0;
  // Conditions turn places down, so try more than are wanted, but not for ever.
  for (let i = 0; i < g.count * 40 && out.length < g.count; i++) {
    const angle = rnd() * Math.PI * 2;
    const far = g.from + (g.to - g.from) * rnd() ** 1.4;
    const [size, turn, shade] = [g.size[0] + (g.size[1] - g.size[0]) * rnd(), rnd() * Math.PI * 2, 0.82 + rnd() * 0.36];
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const r = half / Math.max(Math.abs(c), Math.abs(s)) + far;
    const p = { x: c * r, y: s * r };
    const d = Math.hypot(Math.max(0, Math.abs(p.x) - half), Math.max(0, Math.abs(p.y) - half));
    if (d < g.from) continue;
    if (g.groups && valueNoise(p.x / 17 + g.count, p.y / 17) < 0.05) continue;
    const h = place.height(p, d) - level;
    if (g.height ? h < g.height[0] || h > g.height[1] : place.water && h < -0.3) continue;
    out.push({ ...p, size, turn, shade });
  }
  return out;
}
