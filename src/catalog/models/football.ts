/** Football: goals, balls, a pitch for the garden, and a few things for indoors. */
import * as THREE from 'three';
import { Kit, matte, metal, painted, pile, type Builder, type V3 } from '../kit';

const WHITE = '#f4f3ef';
const DARK = '#1c1d20';

/** Goal netting: a see-through mesh of string, ~12 cm squares. */
const NET_CELL = 0.12;
let netMaterial: THREE.Material | undefined;
function net() {
  if (netMaterial) return netMaterial;
  if (typeof document === 'undefined') {
    netMaterial = new THREE.MeshStandardMaterial({ color: WHITE, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    return netMaterial;
  }
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#fff';
  g.lineWidth = 5;
  g.strokeRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  // alphaTest keeps the holes out of the shadow too.
  netMaterial = new THREE.MeshStandardMaterial({ color: WHITE, map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  return netMaterial;
}

/** A flat piece of net through the given corners (3 or 4, in order), its squares measured in metres. */
function netPanel(k: Kit, corners: V3[]) {
  const p = corners.map((c) => new THREE.Vector3(...c));
  const u = p[1].clone().sub(p[0]).normalize();
  const n = p[2].clone().sub(p[0]).cross(u).normalize();
  const v = u.clone().cross(n);
  const position: number[] = [];
  const uv: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    for (const q of [a, b, c]) {
      position.push(q.x, q.y, q.z);
      const d = q.clone().sub(p[0]);
      uv.push(d.dot(u) / NET_CELL, d.dot(v) / NET_CELL);
    }
  };
  tri(p[0], p[1], p[2]);
  if (p[3]) tri(p[0], p[2], p[3]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  k.part(g, net(), [0, 0, 0]);
}

/**
 * A goal facing +z: posts and crossbar along the front, the net sloping back
 * from the crossbar to a frame on the ground.
 */
const goal = (w: number, h: number, d: number, r: number) => (color: string): THREE.Group => {
  const k = new Kit();
  const m = painted(color, 0.4);
  const front = d / 2 - r;
  const back = -d / 2 + r;
  const x = w / 2 - r;
  k.rod([-x, 0, front], [-x, h - r, front], r, m).rod([x, 0, front], [x, h - r, front], r, m).rod([-x - r, h - r, front], [x + r, h - r, front], r, m);
  // Ground frame round the back, and stays from the top corners down to it.
  const g = r * 0.6;
  k.rod([-x, g, back], [x, g, back], g, m).rod([-x, g, front], [-x, g, back], g, m).rod([x, g, front], [x, g, back], g, m);
  k.rod([-x, h - r, front], [-x, g, back], g, m).rod([x, h - r, front], [x, g, back], g, m);
  netPanel(k, [[-x, h - r, front], [x, h - r, front], [x, 0, back], [-x, 0, back]]);
  for (const s of [-1, 1]) netPanel(k, [[s * x, h - r, front], [s * x, 0, front], [s * x, 0, back]]);
  return k.group;
};

/** Twelve directions to the faces of a dodecahedron: where a classic ball has its dark patches. */
const PHI = (1 + Math.sqrt(5)) / 2;
const PATCHES = [[0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI], [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0], [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1]].map(
  (p) => new THREE.Vector3(...p).normalize(),
);

const football: Builder = (color) => {
  const k = new Kit();
  const r = 0.11;
  const centre = new THREE.Vector3(0, r, 0);
  k.ball(r, [0, r, 0], matte(color, 0.45));
  const patch = new THREE.CircleGeometry(r * 0.36, 5);
  const m = matte(color === WHITE ? DARK : WHITE, 0.45);
  for (const dir of PATCHES) {
    const o = new THREE.Mesh(patch, m);
    o.position.copy(centre).addScaledVector(dir, r * 0.985);
    o.lookAt(o.position.clone().add(dir));
    // Each patch is a flat pentagon on the curve; pushing it out a little keeps its edge above the ball.
    o.position.addScaledVector(dir, r * 0.03);
    o.castShadow = o.receiveShadow = true;
    k.add(o);
  }
  return k.group;
};

/**
 * Pitch markings for a pitch `w` by `d`: halfway line, centre circle, boxes,
 * spots and corner arcs, scaled down from a full pitch's proportions.
 */
function markings(k: Kit, w: number, d: number, y: number, line: number, m: THREE.Material) {
  const t = 0.004;
  const flat = (geometry: THREE.BufferGeometry) => k.part(geometry.rotateX(-Math.PI / 2), m, [0, y + t / 2, 0]);
  const strip = (sx: number, sz: number, cx: number, cz: number) => k.box([sx, t, sz], [cx, y, cz], m, 0);
  // Outline and halfway line.
  strip(w, line, 0, -d / 2 + line / 2);
  strip(w, line, 0, d / 2 - line / 2);
  strip(line, d, -w / 2 + line / 2, 0);
  strip(line, d, w / 2 - line / 2, 0);
  strip(line, d, 0, 0);
  const circle = d * 0.13;
  flat(new THREE.RingGeometry(circle - line / 2, circle + line / 2, 48));
  flat(new THREE.CircleGeometry(line * 1.2, 16));
  for (const s of [-1, 1]) {
    // Penalty box and goal box at each end.
    const end = s * (w / 2 - line / 2);
    for (const [depth, width] of [[w * 0.16, d * 0.6], [w * 0.055, d * 0.27]]) {
      strip(line, width, end - s * depth, 0);
      strip(depth, line, end - (s * depth) / 2, -width / 2);
      strip(depth, line, end - (s * depth) / 2, width / 2);
    }
    flat(new THREE.CircleGeometry(line * 1.2, 16).translate(end - s * w * 0.105, 0, 0));
    // Corner arcs, a quarter circle into the pitch from each corner. The ring
    // is drawn upright, where its y becomes the pitch's -z once laid flat.
    for (const z of [-1, 1]) {
      const a = s > 0 ? (z > 0 ? Math.PI / 2 : Math.PI) : z > 0 ? 0 : -Math.PI / 2;
      const arc = new THREE.RingGeometry(d * 0.03, d * 0.03 + line, 12, 1, a, Math.PI / 2);
      flat(arc.translate(s * (w / 2), -z * (d / 2), 0));
    }
  }
}

/** Mown stripes across the pitch, alternating lighter and darker. */
function stripes(k: Kit, w: number, d: number, h: number, color: string, make: (c: string) => THREE.Material) {
  const n = Math.max(4, Math.round(w / 1.4));
  const light = '#' + new THREE.Color(color).offsetHSL(0, 0, 0.04).getHexString();
  for (let i = 0; i < n; i++) k.box([w / n, h, d], [-w / 2 + (i + 0.5) * (w / n), 0, 0], make(i % 2 ? light : color), 0);
}

const pitch: Builder = (color) => {
  const k = new Kit();
  const [w, d] = [14, 9];
  stripes(k, w, d, 0.012, color, (c) => matte(c, 0.95));
  markings(k, w, d, 0.012, 0.08, matte(WHITE, 0.8));
  return k.group;
};

const pitchRug: Builder = (color) => {
  const k = new Kit();
  const [w, d] = [2, 1.4];
  stripes(k, w, d, 0.01, color, pile);
  markings(k, w - 0.08, d - 0.08, 0.01, 0.025, pile(WHITE));
  return k.group;
};

const cornerFlag: Builder = (color) => {
  const k = new Kit();
  k.cyl(0.012, 0.012, 1.5, [0, 0, 0], painted(WHITE, 0.5), 10);
  k.box([0.3, 0.22, 0.004], [0.16, 1.26, 0], matte(color, 0.7), 0);
  return k.group;
};

/** Table football: a green field in a cabinet, eight rods of little players, red against blue. */
const tableFootball: Builder = (color) => {
  const k = new Kit();
  // Cabinet length and depth; the rods and handles stick out of the sides.
  const [w, d] = [1.4, 0.7];
  const body = painted(color, 0.45);
  const top = 0.95;
  const field = 0.7;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box([0.07, field, 0.07], [sx * (w / 2 - 0.12), 0, sz * (d / 2 - 0.08)], body, 0.01);
  k.box([w - 0.3, 0.05, 0.04], [0, 0.15, 0], body, 0.006);
  // Cabinet walls round the field; the ends have the goal mouths.
  for (const s of [-1, 1]) k.box([w, top - field + 0.04, 0.04], [0, field - 0.04, s * (d / 2 - 0.02)], body, 0.008);
  for (const s of [-1, 1]) {
    k.box([0.05, top - field + 0.04, d - 0.08], [s * (w / 2 - 0.025), field - 0.04, 0], body, 0.008);
    k.box([0.012, 0.07, 0.2], [s * (w / 2 - 0.056), field, 0], matte(DARK, 0.8), 0);
  }
  k.box([w - 0.1, 0.03, d - 0.08], [0, field - 0.03, 0], matte('#3f8a46', 0.85), 0.004);
  markings(k, w - 0.14, d - 0.12, field, 0.008, matte(WHITE, 0.8));
  // Rods across the field: whose players are on each, from the left goal, and how many.
  const rods: [number, number][] = [[0, 1], [0, 2], [1, 3], [0, 5], [1, 5], [0, 3], [1, 2], [1, 1]];
  const steel = metal('#c8cbce', 0.25);
  const grip = matte(DARK, 0.6);
  const teams = [matte('#c0392b', 0.5), matte('#1b5fb8', 0.5)];
  const rodY = field + 0.14;
  const span = d - 0.12;
  rods.forEach(([team, n], i) => {
    const x = -w / 2 + 0.12 + ((w - 0.24) * (i + 0.5)) / rods.length;
    k.rod([x, rodY, -d / 2 - 0.06], [x, rodY, d / 2 + 0.06], 0.008, steel);
    // The handle is on the side of the team that plays the rod.
    const side = team === 0 ? 1 : -1;
    k.rod([x, rodY, side * (d / 2 + 0.06)], [x, rodY, side * (d / 2 + 0.18)], 0.018, grip);
    for (let j = 0; j < n; j++) {
      const pz = -span / 2 + (span * (j + 0.5)) / n;
      k.box([0.03, 0.1, 0.025], [x, rodY - 0.11, pz], teams[team], 0.006);
      k.ball(0.016, [x, rodY + 0.01, pz], matte('#e8c8a8', 0.6));
    }
  });
  k.ball(0.017, [0.05, field + 0.017, 0.04], matte(WHITE, 0.5));
  return k.group;
};

export const footballBuilders = {
  footballGoal: goal(3, 2, 1.2, 0.04),
  miniGoal: goal(1.2, 0.8, 0.6, 0.018),
  football,
  pitch,
  pitchRug,
  cornerFlag,
  foosball: tableFootball,
};
