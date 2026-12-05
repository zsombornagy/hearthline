import * as THREE from 'three';
import type { Vec2 } from '../model/types';

export type P = THREE.Vector3;
export const p3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A simple polygon as a list of triangles. */
export function triangles(poly: Vec2[]): Vec2[][] {
  const points = poly.map((p) => new THREE.Vector2(p.x, p.y));
  return THREE.ShapeUtils.triangulateShape(points, []).map((f) => f.map((i) => poly[i]));
}

/** Triangle soup with material groups; winding is fixed to match a normal hint. */
export class GeoBuilder {
  private groups: { pos: number[]; uv: number[] }[] = [];
  tri(group: number, p: [P, P, P], uv: [number, number][], facing: P) {
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
    const order = n.dot(facing) < 0 ? [0, 2, 1] : [0, 1, 2];
    const g = (this.groups[group] ??= { pos: [], uv: [] });
    for (const i of order) {
      g.pos.push(p[i].x, p[i].y, p[i].z);
      g.uv.push(...uv[i]);
    }
  }
  /** Convex or simple planar polygon, triangulated in the given 2D coordinates. */
  polygon(group: number, points: P[], uv: [number, number][], facing: P) {
    const flat = uv.map(([x, y]) => new THREE.Vector2(x, y));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) this.tri(group, [points[a], points[b], points[c]], [uv[a], uv[b], uv[c]], facing);
  }
  /** Horizontal polygon with holes at height y; UVs are plan metres. */
  slab(group: number, outline: Vec2[], holes: Vec2[][], y: number, up: boolean) {
    const toV = (p: Vec2) => new THREE.Vector2(p.x, p.y);
    const outer = outline.map(toV);
    const inner = holes.map((h) => h.map(toV));
    const all = [outer, ...inner].flat();
    for (const f of THREE.ShapeUtils.triangulateShape(outer.slice(), inner.map((h) => h.slice()))) {
      const [a, b, c] = f.map((i) => all[i]);
      this.tri(group, [p3(a.x, y, a.y), p3(b.x, y, b.y), p3(c.x, y, c.y)], [[a.x, a.y], [b.x, b.y], [c.x, c.y]], p3(0, up ? 1 : -1, 0));
    }
  }
  build(materialCount: number) {
    const geometry = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uv: number[] = [];
    for (let i = 0; i < materialCount; i++) {
      const g = this.groups[i];
      if (!g) continue;
      geometry.addGroup(pos.length / 3, g.pos.length / 3, i);
      for (const x of g.pos) pos.push(x);
      for (const x of g.uv) uv.push(x);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    return geometry;
  }
}
