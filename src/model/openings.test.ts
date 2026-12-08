import { describe, expect, it } from 'vitest';
import { OPENING_STYLES } from './openings';
import { WALL_HEIGHT } from './types';

describe('opening styles', () => {
  it('have unique ids and fit under the ceiling', () => {
    expect(new Set(OPENING_STYLES.map((s) => s.id)).size).toBe(OPENING_STYLES.length);
    for (const s of OPENING_STYLES) expect(s.sill + s.height, s.id).toBeLessThanOrEqual(WALL_HEIGHT - 0.15);
  });

  it('leave arches room for straight jambs below the curve', () => {
    for (const s of OPENING_STYLES.filter((o) => o.shape === 'arch')) expect(s.height - s.width / 2, s.id).toBeGreaterThan(s.kind === 'door' ? 1.95 : 0.5);
  });
});
