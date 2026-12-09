import { describe, expect, it } from 'vitest';
import { CATALOG } from './catalog';
import { coreBuilders } from './models/core';
import { craftBuilders } from './models/crafts';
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
    const sets = [coreBuilders, craftBuilders, gamingBuilders, homeBuilders, kidsBuilders, musicBuilders, plantBuilders, poolBuilders, terraceBuilders, utilityBuilders, wallBuilders];
    const ids = sets.flatMap((s) => Object.keys(s));
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});
