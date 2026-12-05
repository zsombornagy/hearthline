import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeModel } from './merge';

describe('mergeModel', () => {
  it('combines meshes by material, keeping moving parts separate and in place', () => {
    const red = new THREE.MeshStandardMaterial();
    const box = (x: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(), red);
      m.position.x = x;
      return m;
    };
    const leaf = new THREE.Group();
    leaf.name = 'leaf';
    leaf.position.x = 10;
    leaf.add(box(0), box(2));
    const root = new THREE.Group().add(box(-3), box(3), leaf);
    const before = new THREE.Box3().setFromObject(root);
    mergeModel(root);
    let meshes = 0;
    root.traverse((o) => void (o instanceof THREE.Mesh && meshes++));
    expect(meshes).toBe(2);
    expect(leaf.children).toHaveLength(1);
    expect(new THREE.Box3().setFromObject(root)).toEqual(before);
  });
});
