/** Plain three.js builders for the parts of the house. */
import * as THREE from 'three';
import { glass, Kit, matte, metal, wood } from '../catalog/kit';
import { surface } from '../materials/materials';
import { add, cross, dot, lerp2, mul, norm, perp, sub, v } from '../model/geometry';
import { roofShape } from '../model/roof';
import { SPIRAL_POLE, STAIR_RISE, stairLayout, type RailPoint } from '../model/stairs';
import { STOREY, WALL_HEIGHT, type GuardStyle, type Opening, type Roof, type Stair, type Vec2, type Wall } from '../model/types';
import { wallCorners, wallDir, wallLength, wallNormal, wallPieces, type WallPiece } from '../model/walls';
import { openingStyle, type OpeningStyle } from '../model/openings';
import { mergeModel } from '../catalog/merge';
import { GeoBuilder, p3, type P } from './geo';

const CAP = matte('#d9d4ca', 0.9);
const CUT = matte('#34363a', 0.9);

function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Add one solid piece of a wall. Groups: 0 side A, 1 side B, 2 caps. */
function wallPrism(geo: GeoBuilder, walls: Wall[], wall: Wall, piece: WallPiece) {
  const L = wallLength(wall);
  const d = wallDir(wall);
  const n = wallNormal(wall);
  const c = wallCorners(walls, wall);
  const h = wall.thickness / 2;
  const atStart = piece.from < 1e-4;
  const atEnd = piece.to > L - 1e-4;
  const centre = (t: number) => lerp2(wall.a, wall.b, t / L);
  const side = (t: number, s: 1 | -1) => add(centre(t), mul(n, s * h));
  const l0 = atStart ? c.aL : side(piece.from, 1);
  const r0 = atStart ? c.aR : side(piece.from, -1);
  const l1 = atEnd ? c.bL : side(piece.to, 1);
  const r1 = atEnd ? c.bR : side(piece.to, -1);
  const outline: { p: Vec2; group: number }[] = [
    { p: l0, group: 0 },
    { p: l1, group: 2 },
    ...(atEnd ? [{ p: wall.b, group: 2 }] : []),
    { p: r1, group: 1 },
    { p: r0, group: 2 },
    ...(atStart ? [{ p: wall.a, group: 2 }] : []),
  ];
  const mid = centre((piece.from + piece.to) / 2);
  const { bottom, top } = piece;
  outline.forEach(({ p, group }, i) => {
    const q = outline[(i + 1) % outline.length].p;
    const e = sub(q, p);
    if (Math.hypot(e.x, e.y) < 1e-5) return;
    let out = v(e.y, -e.x);
    if (dot(out, sub(lerp2(p, q, 0.5), mid)) < 0) out = mul(out, -1);
    if (group === 0) out = n;
    if (group === 1) out = mul(n, -1);
    const u = (s: Vec2) => (group === 2 ? dot(sub(s, wall.a), n) : dot(sub(s, wall.a), d) * (group === 0 ? -1 : 1));
    geo.polygon(group, [p3(p.x, bottom, p.y), p3(q.x, bottom, q.y), p3(q.x, top, q.y), p3(p.x, top, p.y)], [[u(p), bottom], [u(q), bottom], [u(q), top], [u(p), top]], p3(out.x, 0, out.y));
  });
  const pts = outline.map((o) => o.p).filter((p, i, all) => Math.hypot(p.x - all[(i + 1) % all.length].x, p.y - all[(i + 1) % all.length].y) > 1e-5);
  geo.slab(2, pts, [], top, true);
  geo.slab(2, pts, [], bottom, false);
}

export function buildWall(walls: Wall[], wall: Wall, openings: Opening[], height: number, below = 0): THREE.Mesh {
  const geo = new GeoBuilder();
  const L = wallLength(wall);
  const own = openings.filter((o) => o.wallId === wall.id);
  for (const piece of wallPieces(L, own, height)) wallPrism(geo, walls, wall, piece);
  if (below > 0) wallPrism(geo, walls, wall, { from: 0, to: L, bottom: -below, top: 0 });
  return mesh(geo.build(3), [surface(wall.matA, wall.tintA), surface(wall.matB, wall.tintB), height < WALL_HEIGHT ? CUT : CAP]);
}

/** Door or window, centred on the wall at the opening, x along the wall. */
export const buildOpening = (opening: Opening, thickness: number) => mergeModel(openingParts(opening, thickness));

function openingParts(opening: Opening, thickness: number): THREE.Group {
  const style = openingStyle(opening.style);
  const k = new Kit();
  const { width: w, height: h } = opening;
  const paintable = (kind: OpeningStyle['frame'], color: string | undefined, wooden: string, black: string, white: string) =>
    kind === 'wood' ? wood(color ?? wooden) : kind === 'black' ? (color ? matte(color, 0.45, 0.4) : metal(black, 0.5)) : matte(color ?? white, 0.5);
  const frame = paintable(style.frame, opening.frameColor, '#a87f55', '#25272a', '#f0eee8');
  const f = 0.065;
  const depth = thickness + 0.03;
  const isDoor = opening.kind === 'door';
  for (const s of [-1, 1]) k.box([f, h, depth], [s * (w / 2 - f / 2), 0, 0], frame, 0.006);
  k.box([w - f * 2, f, depth], [0, h - f, 0], frame, 0.006);
  if (!isDoor) {
    k.box([w - f * 2, f, depth], [0, 0, 0], frame, 0.006);
    k.box([w + 0.08, 0.035, depth + 0.09], [0, -0.025, 0], matte('#e4e1d9', 0.5), 0.008);
    const iw = w - f * 2;
    const ih = h - f * 2;
    k.box([iw, ih, 0.012], [0, f, 0], glass(), 0);
    for (let i = 1; i < style.columns; i++) k.box([0.04, ih, 0.05], [-iw / 2 + (iw * i) / style.columns, f, 0], frame, 0.004);
    for (let i = 1; i < style.rows; i++) k.box([iw, 0.03, 0.042], [0, f + (ih * i) / style.rows - 0.015, 0], frame, 0.004);
    return k.group;
  }
  if (style.id === 'archway') return k.group;
  const leaves = style.double ? 2 : 1;
  const lw = (w - f * 2) / leaves;
  for (let i = 0; i < leaves; i++) {
    const hingeSide = leaves === 2 ? (i === 0 ? -1 : 1) : opening.flip ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.name = 'leaf';
    pivot.userData.swing = hingeSide;
    pivot.position.set(hingeSide * (w / 2 - f), 0, 0);
    const leaf = new Kit();
    const x = -hingeSide * (lw / 2);
    const lh = h - f - 0.012;
    if (style.glazed) {
      for (const s of [-1, 1]) leaf.box([0.08, lh, 0.045], [x + s * (lw / 2 - 0.04), 0.008, 0], frame);
      for (const y of [0.008, lh - 0.07]) leaf.box([lw - 0.16, 0.08, 0.045], [x, y, 0], frame);
      leaf.box([lw - 0.16, lh - 0.15, 0.012], [x, 0.085, 0], glass(), 0);
    } else {
      const m = opening.leafColor ? (style.frame === 'wood' ? wood(opening.leafColor) : matte(opening.leafColor, 0.45)) : style.frame === 'wood' ? wood('#96704a') : style.frame === 'black' ? matte('#2e4a43', 0.45) : matte('#f0eee8', 0.5);
      leaf.box([lw - 0.006, lh, 0.044], [x, 0.008, 0], m, 0.006);
      for (const [py, ph] of [[0.16, lh * 0.34], [0.28 + lh * 0.34, lh * 0.5]]) for (const z of [-0.024, 0.024]) leaf.box([lw - 0.24, ph, 0.008], [x, py, z], m, 0.004);
    }
    const hx = -hingeSide * (lw - 0.08);
    for (const z of [-1, 1]) leaf.rod([hx, 1.03, z * 0.02], [hx, 1.03, z * 0.07], 0.012, metal('#c9a25e')).rod([hx, 1.03, z * 0.065], [hx + hingeSide * 0.11, 1.03, z * 0.065], 0.011, metal('#c9a25e'));
    pivot.add(leaf.group);
    k.group.add(pivot);
  }
  return k.group;
}

export const buildStair = (stair: Stair, rails: { left: boolean; right: boolean } = { left: true, right: true }) => mergeModel(stairParts(stair, rails));

const TRIM = () => matte('#efece5', 0.6);
const BLACK = () => metal('#25272a', 0.45);
const OAK = () => wood('#a87f55');
const GUARD_HEIGHT = 0.92;

/** A plan polygon extruded between two heights. */
function prism(poly: Vec2[], from: number, to: number, material: THREE.Material) {
  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false });
  g.rotateX(-Math.PI / 2).translate(0, from, 0);
  return mesh(g, material);
}

/** An upright panel along a→b whose ends may sit at different heights. */
function panel(a: RailPoint, b: RailPoint, from: number, to: number, thickness: number, material: THREE.Material) {
  const d = norm(sub(b, a));
  const side = mul(perp(d), thickness / 2);
  const geo = new GeoBuilder();
  const corner = (p: RailPoint, s: number, y: number) => p3(p.x + side.x * s, p.h + y, p.y + side.y * s);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const quad = (pts: P[], facing: P) => geo.polygon(0, pts, [[0, 0], [length, 0], [length, to - from], [0, to - from]], facing);
  for (const s of [1, -1]) quad([corner(a, s, from), corner(b, s, from), corner(b, s, to), corner(a, s, to)], p3(side.x * s, 0, side.y * s));
  geo.polygon(0, [corner(a, 1, to), corner(b, 1, to), corner(b, -1, to), corner(a, -1, to)], [[0, 0], [length, 0], [length, thickness], [0, thickness]], p3(0, 1, 0));
  for (const [p, s] of [[a, -1], [b, 1]] as const) geo.polygon(0, [corner(p, 1, from), corner(p, -1, from), corner(p, -1, to), corner(p, 1, to)], [[0, 0], [thickness, 0], [thickness, to - from], [0, to - from]], p3(d.x * s, 0, d.y * s));
  const o = mesh(geo.build(1), material);
  o.castShadow = !material.transparent;
  return o;
}

/** Handrail with posts, glass or a solid side along a line. */
function balustrade(k: Kit, line: RailPoint[], style: GuardStyle, railColor?: string) {
  const handrail = railColor ? wood(railColor, 0.45) : OAK();
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i];
    const b = line[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 0.02) continue;
    if (style === 'solid') {
      k.add(panel(a, b, -0.05, GUARD_HEIGHT, 0.06, TRIM()), panel(a, b, GUARD_HEIGHT, GUARD_HEIGHT + 0.04, 0.085, handrail));
      continue;
    }
    if (style === 'spindles') {
      // Painted turned balusters under a moulded oak rail, about 11 cm apart.
      k.add(panel(a, b, GUARD_HEIGHT - 0.03, GUARD_HEIGHT + 0.03, 0.07, handrail));
      const count = Math.max(1, Math.round(length / 0.11));
      for (let j = 0; j <= count; j++) {
        const p = lerp2(a, b, j / count);
        const h = a.h + ((b.h - a.h) * j) / count;
        const post = j === 0 || j === count;
        k.box(post ? [0.08, GUARD_HEIGHT + 0.08, 0.08] : [0.028, GUARD_HEIGHT - 0.03, 0.028], [p.x, h, p.y], TRIM(), 0.004);
      }
      continue;
    }
    k.rod([a.x, a.h + GUARD_HEIGHT, a.y], [b.x, b.h + GUARD_HEIGHT, b.y], 0.028, handrail);
    if (style === 'glass') k.add(panel(a, b, 0.08, GUARD_HEIGHT - 0.06, 0.012, glass()));
    if (style === 'cable') for (let c = 1; c <= 6; c++) k.rod([a.x, a.h + c * 0.13, a.y], [b.x, b.h + c * 0.13, b.y], 0.003, metal('#c8cbce', 0.25));
    const count = Math.max(1, Math.round(length / (style === 'glass' || style === 'cable' ? 1.1 : 0.4)));
    for (let j = 0; j <= count; j++) {
      const p = lerp2(a, b, j / count);
      const h = a.h + ((b.h - a.h) * j) / count;
      k.rod([p.x, h, p.y], [p.x, h + GUARD_HEIGHT, p.y], style === 'glass' || style === 'cable' ? 0.02 : 0.012, BLACK());
    }
  }
}

function stairParts(stair: Stair, rails: { left: boolean; right: boolean }): THREE.Group {
  const k = new Kit();
  const tread = surface(stair.material);
  const open = stair.treads === 'open';
  const layout = stairLayout(stair);
  const spiral = stair.shape === 'spiral';
  for (const { poly, top, landing } of layout.steps) {
    k.add(prism(poly, top - 0.05, top, tread));
    // Closed stairs have a boxed-in underside that follows the steps.
    if (!open) k.add(prism(poly, Math.max(0, top - (spiral ? STAIR_RISE + 0.03 : 0.36)), top - 0.05, TRIM()));
    if (landing) {
      const c = mul(poly.reduce(add, v(0, 0)), 1 / poly.length);
      for (const p of poly) {
        const q = lerp2(p, c, 0.1);
        k.rod([q.x, 0, q.y], [q.x, top - 0.05, q.y], 0.03, BLACK());
      }
    }
  }
  if (spiral) k.cyl(SPIRAL_POLE, SPIRAL_POLE, STOREY + GUARD_HEIGHT, [0, 0, 0], BLACK());
  else if (open) {
    // Two steel stringers carry open treads.
    for (const line of layout.banisters) for (let i = 0; i + 1 < line.length; i++) k.add(panel(line[i], line[i + 1], -0.2, -0.07, 0.04, BLACK()));
  }
  // Rail lines start at floor level, half a riser below the first tread.
  layout.banisters.forEach((line, i) => {
    if (!rails[layout.sides[i]]) return;
    balustrade(k, line.map((p) => ({ ...p, h: Math.min(STOREY, p.h + STAIR_RISE / 2) })), stair.guard ?? 'posts', stair.railColor);
  });
  return k.group;
}

/**
 * The sides of a stair opening through the floor: plastered faces from the
 * ceiling below up to the floor above, so the floor reads as a solid slab.
 */
export function buildWell(outline: Vec2[], depth: number): THREE.Mesh {
  const geo = new GeoBuilder();
  // Faces look into the opening whichever way the outline winds.
  const winding = Math.sign(outline.reduce((s, p, i) => s + cross(p, outline[(i + 1) % outline.length]), 0)) || 1;
  let u = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-4) return;
    const inward = mul(perp(norm(sub(b, a))), winding);
    geo.polygon(0, [p3(a.x, -depth, a.y), p3(b.x, -depth, b.y), p3(b.x, 0, b.y), p3(a.x, 0, a.y)], [[u, 0], [u + l, 0], [u + l, depth], [u, depth]], p3(inward.x, 0, inward.y));
    u += l;
  });
  const o = mesh(geo.build(1), matte('#ece8e0', 0.9));
  o.castShadow = false;
  return o;
}

/** Guard rails on the upper floor, around the stair opening. World plan coordinates. */
export function buildGuards(runs: [Vec2, Vec2][], style: GuardStyle, railColor?: string): THREE.Group {
  const k = new Kit();
  for (const [a, b] of runs) balustrade(k, [{ ...a, h: 0 }, { ...b, h: 0 }], style, railColor);
  return mergeModel(k.group);
}

export function buildRoof(roof: Roof): THREE.Group {
  const group = new THREE.Group();
  const shape = roofShape(roof);
  const geo = new GeoBuilder();
  const T = 0.14;
  for (const plane of shape.planes) {
    const base = plane.map(([x, y, z]) => p3(x, y, z));
    const top = base.map((p) => p.clone().setY(p.y + T));
    const normal = base[1].clone().sub(base[0]).cross(base[2].clone().sub(base[0])).normalize();
    if (normal.y < 0) normal.negate();
    const along = Math.abs(normal.x) > Math.abs(normal.z) ? p3(0, 0, 1) : p3(1, 0, 0);
    const down = normal.clone().cross(along).normalize();
    if (down.y > 0) down.negate();
    const uv = (p: P): [number, number] => [p.dot(along), p.dot(down)];
    geo.polygon(0, top, top.map(uv), normal);
    geo.polygon(1, base, base.map(uv), normal.clone().negate());
    const centre = base.reduce((s, p) => s.add(p), p3(0, 0, 0)).divideScalar(base.length);
    base.forEach((p, i) => {
      const j = (i + 1) % base.length;
      const out = p.clone().add(base[j]).multiplyScalar(0.5).sub(centre).setY(0);
      const l = p.distanceTo(base[j]);
      geo.polygon(2, [p, base[j], top[j], top[i]], [[0, 0], [l, 0], [l, T], [0, T]], out);
    });
  }
  for (const gable of shape.gables) {
    const pts = gable.map(([x, y, z]) => p3(x, y, z));
    const alongX = pts.every((p) => Math.abs(p.z - pts[0].z) < 1e-6);
    const uv = pts.map((p): [number, number] => [alongX ? p.x : p.z, p.y]);
    const out = alongX ? p3(0, 0, Math.sign(pts[0].z) || -1) : p3(Math.sign(pts[0].x), 0, 0);
    geo.polygon(3, pts, uv, out);
    geo.polygon(1, pts, uv, out.clone().negate());
  }
  group.add(mesh(geo.build(4), [surface(roof.material), matte('#d8d2c4', 0.9), matte('#ece9e1', 0.6), surface(roof.gableMaterial)]));
  if (roof.type === 'gable' || roof.type === 'hip') {
    const ridge = roofShape(roof).planes[0].slice(2);
    const k = new Kit().rod([ridge[0][0], ridge[0][1] + T, 0], [ridge[1][0], ridge[1][1] + T, 0], 0.07, matte('#3a3c40', 0.8));
    group.add(k.group);
  }
  return group;
}

/** True if segment direction a→b runs the same way as the wall. */
export const sameWay = (a: Vec2, b: Vec2) => Math.abs(cross(a, b)) < 1e-6 && dot(a, b) > 0;
