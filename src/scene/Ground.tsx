import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { surface, textureScale, textureSet, textureTint } from '../materials/materials';
import { itemDef } from '../catalog/catalog';
import { poolRects } from '../model/pools';
import { GROUND_COVERS, vertexPosition } from '../model/terrain';
import type { Terrain } from '../model/types';
import { useStore } from '../store/store';
import { GeoBuilder } from './geo';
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

export function Ground({ terrain }: { terrain: Terrain }) {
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
    g.computeVertexNormals();
    return g;
  }, [terrain]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const surround = useMemo(() => {
    const square = (r: number) => [{ x: -r, y: -r }, { x: r, y: -r }, { x: r, y: r }, { x: -r, y: r }];
    const b = new GeoBuilder();
    b.slab(0, square(320), [square(terrain.size / 2)], -0.01, true);
    return b.build(1);
  }, [terrain.size]);
  return (
    <>
      <mesh name="terrain" geometry={geometry} material={material} receiveShadow />
      <mesh geometry={surround} material={surface('grass')} receiveShadow />
    </>
  );
}
