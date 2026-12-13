import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CATALOG, instantiate, itemDef } from './catalog';
import { setPictures } from '../materials/pictures';
import { FINISHES, partLabels, partsOf, showsTexture } from './parts';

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

  it('lays a texture out as asked, sharing the picture with the original', () => {
    const table = itemDef('diningTable')!;
    const top = partNamed('diningTable', 'Top');
    expect(top.textured).toBe(true);
    const plain = ofPart(instantiate(table, 0, { parts: { [top.id]: { finish: 'wood' } } }), top.id)[0];
    const laid = ofPart(instantiate(table, 0, { parts: { [top.id]: { finish: 'wood', layout: { size: 2, turn: 90, shift: [0.25, 0], repeat: 'mirror' } } } }), top.id)[0];
    const a = (plain.material as THREE.MeshStandardMaterial).map!;
    const b = (laid.material as THREE.MeshStandardMaterial).map!;
    expect(b.source).toBe(a.source);
    expect(b.repeat.x).toBeCloseTo(a.repeat.x / 2);
    expect(b.rotation).toBeCloseTo(Math.PI / 2);
    expect(b.offset.x).toBeCloseTo(-0.25);
    expect(b.wrapS).toBe(THREE.MirroredRepeatWrapping);
    expect((laid.material as THREE.MeshStandardMaterial).normalMap!.repeat.x).toBeCloseTo(b.repeat.x);
    // The same layout again is the same material, so a slider drag does not pile them up.
    const again = ofPart(instantiate(table, 0, { parts: { [top.id]: { finish: 'wood', layout: { size: 2, turn: 90, shift: [0.25, 0], repeat: 'mirror' } } } }), top.id)[0];
    expect(again.material).toBe(laid.material);
  });

  it('lays a texture once over each face, running 0 to 1 across it', () => {
    const table = itemDef('diningTable')!;
    const top = partNamed('diningTable', 'Top');
    const once = ofPart(instantiate(table, 0, { parts: { [top.id]: { layout: { repeat: 'once' } } } }), top.id)[0];
    const map = (once.material as THREE.MeshStandardMaterial).map!;
    expect(map.wrapS).toBe(THREE.ClampToEdgeWrapping);
    expect(map.repeat.x).toBe(1);
    const uv = once.geometry.getAttribute('uv');
    const us = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    expect(Math.min(...us)).toBeCloseTo(0);
    expect(Math.max(...us)).toBeCloseTo(1);
  });

  it('offers a layout only where a texture shows', () => {
    const top = partNamed('diningTable', 'Top');
    expect(showsTexture(top)).toBe(true);
    expect(showsTexture(top, { finish: 'plain' })).toBe(false);
    expect(showsTexture(top, { finish: 'stripes' })).toBe(true);
    // A layout on a plain part changes nothing.
    const table = itemDef('diningTable')!;
    const plain = ofPart(instantiate(table, 0, { parts: { [top.id]: { finish: 'plain' } } }), top.id)[0];
    const laid = ofPart(instantiate(table, 0, { parts: { [top.id]: { finish: 'plain', layout: { size: 2 } } } }), top.id)[0];
    expect(laid.material).toBe(plain.material);
  });

  it('shows a picture of your own on a part, as it is, and the original once it is deleted', () => {
    const table = itemDef('diningTable')!;
    const top = partNamed('diningTable', 'Top');
    const look = { parts: { [top.id]: { finish: 'picture:pTest' } } };
    const was = ofPart(instantiate(table, 0, { parts: { x: {} } }), top.id)[0].material;
    setPictures([{ id: 'pTest', size: 0.5, width: 200, height: 100, url: 'data:,' }]);
    const shown = ofPart(instantiate(table, 0, look), top.id)[0].material as THREE.MeshStandardMaterial;
    expect(shown.color.getHexString()).toBe('ffffff');
    // Half a metre across, so a quarter of a metre tall.
    expect([shown.map!.repeat.x, shown.map!.repeat.y]).toEqual([2, 4]);
    expect(showsTexture(top, look.parts[top.id])).toBe(true);
    // A colour of its own tints it.
    const tinted = ofPart(instantiate(table, 0, { parts: { [top.id]: { finish: 'picture:pTest', color: '#ff0000' } } }), top.id)[0];
    expect(color(tinted)).toBe('#ff0000');
    setPictures([]);
    expect(ofPart(instantiate(table, 0, look), top.id)[0].material).toBe(was);
  });
});
