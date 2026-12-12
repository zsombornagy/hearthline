/** Fewer draw calls: combine the meshes of a model that share a material. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Named groups (such as door leaves) move on their own, so each is merged separately. */
export function mergeModel<T extends THREE.Object3D>(root: T): T {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { host: THREE.Object3D; meshes: THREE.Mesh[] }>();
  const visit = (o: THREE.Object3D, host: THREE.Object3D) => {
    if (o !== root && o.name) host = o;
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !Array.isArray(o.material) && !o.children.length) {
      // Only meshes that look and behave alike, and are the same part, can become one.
      const key = `${host.uuid}:${o.userData.part}:${o.material.uuid}:${o.castShadow}:${o.receiveShadow}:${o.visible}:${o.renderOrder}`;
      if (!buckets.has(key)) buckets.set(key, { host, meshes: [] });
      buckets.get(key)!.meshes.push(o);
    }
    for (const child of o.children) visit(child, host);
  };
  visit(root, root);

  for (const { host, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    const inverse = host.matrixWorld.clone().invert();
    const parts = meshes.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      return g.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
    });
    const geometry = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    if (!geometry) continue;
    const merged = new THREE.Mesh(geometry, meshes[0].material);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    merged.visible = meshes[0].visible;
    merged.renderOrder = meshes[0].renderOrder;
    merged.userData.part = meshes[0].userData.part;
    // Which of the original meshes went in; see coloured.ts.
    merged.userData.from = meshes.flatMap((m) => m.userData.from ?? []);
    for (const m of meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    host.add(merged);
  }
  return root;
}
