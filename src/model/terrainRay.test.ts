import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { applyBrush, createTerrain, rayToTerrain, terrainHeight, vertexPosition } from './terrain';

/** The ground as the scene draws it, to compare against three.js's own ray test. */
function groundMesh(t: ReturnType<typeof createTerrain>) {
  const g = new THREE.PlaneGeometry(t.size, t.size, t.res - 1, t.res - 1).rotateX(-Math.PI / 2);
  const pos = g.getAttribute('position');
  for (let j = 0; j < t.res; j++) for (let i = 0; i < t.res; i++) {
    const p = vertexPosition(t, i, j);
    pos.setXYZ(j * t.res + i, p.x, t.heights[j * t.res + i], p.y);
  }
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial());
}

describe('aiming at the ground', () => {
  let t = createTerrain();
  t = applyBrush(t, { x: 4, y: -3 }, 6, 'raise', 1.5);
  t = applyBrush(t, { x: -8, y: 6 }, 4, 'lower', 1);
  t = applyBrush(t, { x: 10, y: 10 }, 3, 'raise', 2.5);
  const mesh = groundMesh(t);

  it('lands where three.js finds the triangles', () => {
    const ray = new THREE.Raycaster();
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 200; n++) {
      const origin = new THREE.Vector3(rand() * 80 - 40, 5 + rand() * 40, rand() * 80 - 40);
      const target = new THREE.Vector3(rand() * 60 - 30, 0, rand() * 60 - 30);
      ray.set(origin, target.sub(origin).normalize());
      const mine = rayToTerrain(t, ray.ray.origin, ray.ray.direction);
      const theirs = ray.intersectObject(mesh)[0];
      if (!theirs) continue;
      expect(mine).not.toBeNull();
      // Triangles and the smooth lookup differ a little inside a cell.
      expect(Math.abs(mine! - theirs.distance)).toBeLessThan(0.15);
    }
  });

  it('hits the ground straight below and misses outside the plot or from beneath', () => {
    const down = { x: 0, y: -1, z: 0 };
    expect(rayToTerrain(t, { x: 4, y: 20, z: -3 }, down)).toBeCloseTo(20 - terrainHeight(t, { x: 4, y: -3 }), 3);
    expect(rayToTerrain(t, { x: 40, y: 20, z: 0 }, down)).toBeNull();
    expect(rayToTerrain(t, { x: 0, y: -5, z: 0 }, { x: 0, y: 1, z: 0 })).toBeNull();
    expect(rayToTerrain(t, { x: 0, y: 10, z: 0 }, { x: 1, y: 0.2, z: 0 })).toBeNull();
  });
});
