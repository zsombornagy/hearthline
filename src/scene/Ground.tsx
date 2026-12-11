import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { textureScale, textureSet, textureTint } from '../materials/materials';
import { itemDef } from '../catalog/catalog';
import { poolRects } from '../model/pools';
import { landHeight, surroundLines } from '../model/surround';
import { GROUND_COVERS, rayToTerrain, vertexPosition } from '../model/terrain';
import type { Terrain } from '../model/types';
import { useStore } from '../store/store';
import { wake } from './render';

/** In-ground pools the lawn is cut away for: centre and angle, then half sizes. */
const MAX_POOLS = 8;
const pools = {
  poolCount: { value: 0 },
  poolAt: { value: Array.from({ length: MAX_POOLS }, () => new THREE.Vector4()) },
  poolSize: { value: Array.from({ length: MAX_POOLS }, () => new THREE.Vector2()) },
};

/** Lawn material that blends in the other ground covers by vertex weight. */
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = (shader) => {
    GROUND_COVERS.forEach((id, i) => {
      shader.uniforms[`cover${i}`] = { value: textureSet(id).map };
      shader.uniforms[`tint${i}`] = { value: new THREE.Color(textureTint(id)) };
    });
    Object.assign(shader.uniforms, pools);
    const scales = GROUND_COVERS.map((id) => textureScale(id).toFixed(3));
    shader.vertexShader = `attribute vec3 weights;\nvarying vec3 vWeights;\nvarying vec2 vPlan;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWeights = weights;\nvPlan = position.xz;',
    );
    shader.fragmentShader = `uniform sampler2D cover0, cover1, cover2, cover3;\nuniform vec3 tint1, tint2, tint3;\nuniform int poolCount;\nuniform vec4 poolAt[${MAX_POOLS}];\nuniform vec2 poolSize[${MAX_POOLS}];\nvarying vec3 vWeights;\nvarying vec2 vPlan;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `for (int i = 0; i < ${MAX_POOLS}; i++) {
         if (i >= poolCount) break;
         vec2 d = vPlan - poolAt[i].xy;
         vec2 l = vec2(d.x * poolAt[i].z + d.y * poolAt[i].w, -d.x * poolAt[i].w + d.y * poolAt[i].z);
         if (abs(l.x) < poolSize[i].x && abs(l.y) < poolSize[i].y) discard;
       }
       vec3 lawn = texture2D(cover0, vPlan / ${scales[0]}).rgb;
       // A second, larger sample hides the repetition.
       lawn *= 0.55 + 2.8 * texture2D(cover0, vPlan / 23.0).g;
       vec3 w = clamp(vWeights, 0.0, 1.0);
       vec3 ground = lawn * max(0.0, 1.0 - w.x - w.y - w.z)
         + texture2D(cover1, vPlan / ${scales[1]}).rgb * tint1 * w.x
         + texture2D(cover2, vPlan / ${scales[2]}).rgb * tint2 * w.y
         + texture2D(cover3, vPlan / ${scales[3]}).rgb * tint3 * w.z;
       diffuseColor.rgb *= ground;`,
    );
  };
  return m;
}

/** `base` is where the plot's zero height is, seen from the house; see levelledTerrain. */
export function Ground({ terrain, base }: { terrain: Terrain; base: number }) {
  const material = useMemo(groundMaterial, []);
  const items = useStore((s) => s.project.floors[0].items);
  useEffect(() => {
    const list = poolRects(items, itemDef).slice(0, MAX_POOLS);
    pools.poolCount.value = list.length;
    list.forEach((p, i) => {
      pools.poolAt.value[i].set(p.x, p.y, Math.cos(p.rot), Math.sin(p.rot));
      // A hair smaller, so the coping always covers the cut edge.
      pools.poolSize.value[i].set(p.hw - 0.01, p.hd - 0.01);
    });
    wake();
  }, [items]);
  const geometry = useMemo(() => {
    const { res, size } = terrain;
    const g = new THREE.PlaneGeometry(size, size, res - 1, res - 1).rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position');
    const weights = new Float32Array(res * res * 3);
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const k = j * res + i;
        const p = vertexPosition(terrain, i, j);
        pos.setXYZ(k, p.x, terrain.heights[k], p.y);
        if (terrain.paint[k] > 0) weights[k * 3 + terrain.paint[k] - 1] = 1;
      }
    }
    g.setAttribute('weights', new THREE.BufferAttribute(weights, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(landNormals(terrain, base, pos), 3));
    return g;
  }, [terrain, base]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // Aiming at the ground walks its height grid instead of testing its 29,000
  // triangles one by one, which made every mouse move slow on older machines.
  const mesh = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    m.raycast = (raycaster, hits) => {
      const { origin, direction } = raycaster.ray;
      const distance = rayToTerrain(terrain, origin, direction);
      if (distance == null || distance < raycaster.near || distance > raycaster.far) return;
      hits.push({ distance, point: raycaster.ray.at(distance, new THREE.Vector3()), object: m });
    };
  }, [terrain]);
  // The land outside depends only on the heights along the plot's edge, so a
  // brush stroke inside the plot does not rebuild it (that took ~30 ms a step).
  const edge = edgeKey(terrain);
  const surround = useMemo(() => landGeometry(terrain, base), [edge, terrain.size, terrain.res, base]);
  useEffect(() => () => surround.dispose(), [surround]);
  return (
    <>
      <mesh ref={mesh} name="terrain" geometry={geometry} material={material} receiveShadow />
      <mesh geometry={surround} material={material} receiveShadow userData={{ noPick: true }} />
    </>
  );
}

/**
 * The land around the plot, with a hole where the plot is. Its inner edge
 * shares the plot's vertices and heights, so the two meet without a seam.
 */
function landGeometry(terrain: Terrain, base: number) {
  const lines = surroundLines(terrain);
  const n = lines.length;
  const half = terrain.size / 2 + 1e-6;
  const positions = new Float32Array(n * n * 3);
  const inner = (x: number, y: number) => Math.abs(x) < half - 1e-3 && Math.abs(y) < half - 1e-3;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const p = { x: lines[i], y: lines[j] };
      // Points strictly inside the plot belong to no triangle here.
      positions.set([p.x, inner(p.x, p.y) ? 0 : landHeight(terrain, p, base), p.y], (j * n + i) * 3);
    }
  }
  const index: number[] = [];
  const inside = (a: number) => Math.abs(a) < half;
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      // Cells of the plot itself are left out.
      if (inside((lines[i] + lines[i + 1]) / 2) && inside((lines[j] + lines[j + 1]) / 2)) continue;
      const a = j * n + i;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3);
  g.setAttribute('position', position);
  g.setAttribute('normal', new THREE.BufferAttribute(landNormals(terrain, base, position, inner), 3));
  g.setAttribute('weights', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  g.setIndex(index);
  return g;
}

/**
 * Normals from the height field rather than the triangles, so the plot and
 * the land around it shade alike where they meet.
 */
function landNormals(terrain: Terrain, base: number, pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, skip?: (x: number, y: number) => boolean) {
  const out = new Float32Array(pos.count * 3);
  const e = 0.5;
  const n = new THREE.Vector3();
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k);
    const y = pos.getZ(k);
    if (skip?.(x, y)) {
      out[k * 3 + 1] = 1;
      continue;
    }
    const dx = landHeight(terrain, { x: x + e, y }, base) - landHeight(terrain, { x: x - e, y }, base);
    const dy = landHeight(terrain, { x, y: y + e }, base) - landHeight(terrain, { x, y: y - e }, base);
    n.set(-dx, 2 * e, -dy).normalize().toArray(out, k * 3);
  }
  return out;
}

/** The heights along the plot's edge, which are all the land outside depends on. */
function edgeKey(t: Terrain) {
  const r = t.res;
  const h = t.heights;
  const out: number[] = [];
  for (let i = 0; i < r; i++) out.push(h[i], h[(r - 1) * r + i], h[i * r], h[i * r + r - 1]);
  return out.join();
}
