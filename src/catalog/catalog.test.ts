import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeModel } from './merge';
import { SCREEN_ITEMS } from './screens';
import { CATALOG, itemDef, lowestElevation } from './catalog';
import { coreBuilders } from './models/core';
import { craftBuilders } from './models/crafts';
import { footballBuilders } from './models/football';
import { gamingBuilders } from './models/gaming';
import { homeBuilders } from './models/home';
import { kidsBuilders } from './models/kids';
import { musicBuilders } from './models/music';
import { plantBuilders } from './models/plants';
import { poolBuilders } from './models/pools';
import { terraceBuilders } from './models/terrace';
import { utilityBuilders } from './models/utility';
import { wallBuilders } from './models/wall';

describe('catalogue', () => {
  it('lets decks sink into the ground but keeps their top just above it', () => {
    expect(lowestElevation(itemDef('raisedDeck')!)).toBeCloseTo(-0.57);
    expect(lowestElevation(itemDef('deck')!)).toBeCloseTo(-0.09);
    expect(lowestElevation(itemDef('sofa')!)).toBe(0);
    expect(lowestElevation(itemDef('balcony')!)).toBe(0);
  });

  it('has unique ids', () => {
    const seen = new Set<string>();
    const dupes = CATALOG.filter((d) => seen.has(d.id) || !seen.add(d.id)).map((d) => d.id);
    expect(dupes).toEqual([]);
  });

  it('gives every item a builder and colour swatches the colour picker understands', () => {
    for (const d of CATALOG) {
      expect(typeof d.build, d.id).toBe('function');
      for (const c of d.variants) expect(c, d.id).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('has one model per id across the model files', () => {
    const sets = [coreBuilders, craftBuilders, footballBuilders, gamingBuilders, homeBuilders, kidsBuilders, musicBuilders, plantBuilders, poolBuilders, terraceBuilders, utilityBuilders, wallBuilders];
    const ids = sets.flatMap((s) => Object.keys(s));
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});

describe('merging model parts', () => {
  it('keeps parts that take shadows differently apart', () => {
    const root = new THREE.Group();
    const m = new THREE.MeshStandardMaterial();
    const part = (receive: boolean) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), m);
      mesh.receiveShadow = receive;
      root.add(mesh);
    };
    part(true);
    part(true);
    part(false);
    mergeModel(root);
    expect(root.children.map((c) => (c as THREE.Mesh).receiveShadow).sort()).toEqual([false, true]);
  });
});

describe('screens', () => {
  it('names only real catalogue pieces as having screens', () => {
    for (const id of SCREEN_ITEMS) expect(CATALOG.some((d) => d.id === id), id).toBe(true);
  });
});
