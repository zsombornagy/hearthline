import { describe, expect, it } from 'vitest';
import { CATALOG } from './catalog';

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
});
