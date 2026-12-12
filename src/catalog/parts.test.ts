import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CATALOG, instantiate, itemDef } from './catalog';
import { FINISHES, partLabels, partsOf } from './parts';

/** Models draw their textures and pictures on canvases, which only a browser has. */
const pen: any = new Proxy(() => pen, { get: (_, k) => (k === 'data' ? { set() {} } : k === Symbol.toPrimitive ? () => 0 : pen), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => pen });

const meshes = (root: THREE.Object3D) => {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => void (o instanceof THREE.Mesh && list.push(o)));
  return list;
};
const ofPart = (root: THREE.Object3D, id: string) => meshes(root).filter((o) => o.userData.part === id);
const color = (o: THREE.Mesh) => `#${(o.material as THREE.MeshStandardMaterial).color.getHexString()}`;
const partNamed = (id: string, name: string) => partsOf(itemDef(id)!, itemDef(id)!.variants[0]).find((p) => p.name === name)!;

describe('furniture parts', () => {
  it('labels the meshes of every piece the same way in all its colours', () => {
    for (const d of CATALOG) for (const c of d.variants) expect(meshes(d.build(c)).length, `${d.id} ${c}`).toBe(partLabels(d).ids.length);
  }, 60000);

  it('gives every piece at least one part, and not too many to choose from', () => {
    for (const d of CATALOG) {
      const parts = partsOf(d, d.variants[0]);
      expect(parts.length, d.id).toBeGreaterThan(0);
      expect(parts.length, d.id).toBeLessThanOrEqual(24);
      expect(new Set(parts.map((p) => p.name)).size, d.id).toBe(parts.length);
    }
  }, 60000);

  it('builds the same shape in every colour, so colours can share it', () => {
    const shape = (d: (typeof CATALOG)[number], c: string) => {
      const root = d.build(c);
      root.updateMatrixWorld(true);
      return meshes(root).map((o) => {
        const { min, max } = new THREE.Box3().setFromObject(o);
        return [...min.toArray(), ...max.toArray(), o.geometry.getAttribute('position').count].map((n) => Math.round(n * 1e4)).join();
      });
    };
    for (const d of CATALOG) {
      const first = shape(d, d.variants[0]);
      for (const c of [...d.variants.slice(1), '#12ab34']) expect(shape(d, c), `${d.id} ${c}`).toEqual(first);
    }
  }, 60000);

  it('draws each colour with its own materials on one shared geometry', () => {
    const sofa = itemDef('sofa')!;
    const geometries = new Set<THREE.BufferGeometry>();
    for (let i = 10; i < 40; i++) {
      const made = instantiate(sofa, 0, { color: `#aa00${i}` });
      meshes(made).forEach((o) => geometries.add(o.geometry));
      expect(meshes(made).map(color)).toContain(`#aa00${i}`);
    }
    expect(geometries.size).toBeLessThan(10);
  });

  it('gives every mesh the material it is built with, in all colours', () => {
    for (const d of CATALOG) for (const c of [...d.variants, '#12ab34']) {
      // Made-up materials are new each time, so compare what they look like.
      const looks = (root: THREE.Object3D) => [...new Set(meshes(root).flatMap((o) => o.material).map((m) => JSON.stringify([m.type, (m as THREE.MeshStandardMaterial).color?.getHexString(), (m as THREE.MeshStandardMaterial).roughness, m.side])))].sort();
      expect(looks(instantiate(d, 0, { color: c })), `${d.id} ${c}`).toEqual(looks(d.build(c)));
    }
  }, 60000);

  it('tells a table top from its legs though both are the same wood', () => {
    const names = partsOf(itemDef('diningTable')!, '#a87f55').map((p) => p.name);
    expect(names).toContain('Top');
    expect(names).toContain('Legs');
  });

  it('keeps part ids the same whatever colour the piece is', () => {
    const sofa = itemDef('sofa')!;
    expect(partsOf(sofa, '#ff0000').map((p) => p.id).sort()).toEqual(partsOf(sofa, '#00ff00').map((p) => p.id).sort());
  });

  it('changes only the part that was chosen', () => {
    const table = itemDef('diningTable')!;
    const legs = partNamed('diningTable', 'Legs');
    const top = partNamed('diningTable', 'Top');
    const made = instantiate(table, 0, { parts: { [legs.id]: { color: '#ff0000', finish: 'plain' } } });
    expect(ofPart(made, legs.id).map(color)).toEqual(['#ff0000']);
    expect(ofPart(made, top.id).map(color)).not.toContain('#ff0000');
    // Nor any other table.
    expect(meshes(instantiate(table, 0)).map(color)).not.toContain('#ff0000');
  });

  it('keeps the colour when only the finish changes', () => {
    const legs = partNamed('diningTable', 'Legs');
    const made = instantiate(itemDef('diningTable')!, 0, { parts: { [legs.id]: { finish: 'plain' } } });
    expect(ofPart(made, legs.id).map(color)).toEqual([legs.color]);
  });

  it('makes every finish, and leaves parts and finishes it does not know alone', () => {
    const table = itemDef('diningTable')!;
    const legs = partNamed('diningTable', 'Legs');
    const was = ofPart(instantiate(table, 0, { parts: { x: {} } }), legs.id)[0].material;
    for (const f of FINISHES) {
      const now = ofPart(instantiate(table, 0, { parts: { [legs.id]: { finish: f.id } } }), legs.id)[0].material;
      expect(now === was, f.id).toBe(false);
    }
    expect(ofPart(instantiate(table, 0, { parts: { [legs.id]: { finish: 'cheese' } } }), legs.id)[0].material).toBe(was);
  });
});
