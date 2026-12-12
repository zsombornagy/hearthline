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
