import { describe, expect, it } from 'vitest';
import { grow, placeOf, PLACES } from './places';
import { checkProject, createProject } from './project';
import { landHeight, outside } from './surround';
import { applyBrush, createTerrain, terrainHeight, vertexPosition } from './terrain';
import { walkerHeight } from './walk';

const flat = createTerrain();
const half = flat.size / 2;

describe('surroundings', () => {
  it('all meet the plot at the height of its edge', () => {
    const raised = applyBrush(createTerrain(), { x: 30, y: 0 }, 6, 'raise', 2);
    for (const place of PLACES) {
      for (let i = 0; i < raised.res; i += 4) {
        for (const p of [vertexPosition(raised, raised.res - 1, i), vertexPosition(raised, i, 0)]) {
          const beyond = { x: p.x * (1 + 1e-9), y: p.y * (1 + 1e-9) };
          expect(landHeight(raised, beyond, 0, place.id), place.id).toBeCloseTo(terrainHeight(raised, p), 4);
        }
      }
    }
  });

  it('keep water off the plot and within the area it is drawn in', () => {
    for (const place of PLACES) {
      if (!place.water) continue;
      const { level, area: [x0, y0, x1, y1] } = place.water;
      let wet = 0;
      for (let x = -300; x <= 300; x += 3) for (let y = -300; y <= 300; y += 3) {
        const p = { x, y };
        const d = outside(flat, p);
        if (d === 0 || landHeight(flat, p, 0, place.id) > level) continue;
        wet++;
        expect(d, `${place.id} at ${x}, ${y}`).toBeGreaterThan(2);
        expect(x >= x0 && x <= x1 && y >= y0 && y <= y1, `${place.id} dry hollow at ${x}, ${y}`).toBe(true);
      }
      expect(wet, place.id).toBeGreaterThan(20);
    }
  });

  it('grow the same things every time, outside the plot, and no trees in the water', () => {
    for (const place of PLACES) for (const g of place.growth) {
      const list = grow(place, g, half);
      expect(list, place.id).toEqual(grow(place, g, half));
      expect(list.length, `${place.id} ${g.kind}`).toBeGreaterThan(g.count * 0.5);
      expect(list.length).toBeLessThanOrEqual(g.count);
      for (const p of list) {
        expect(outside(flat, p)).toBeGreaterThanOrEqual(g.from);
        if (place.water && /tree|palm|conifer/i.test(g.kind) && g.kind !== 'deadTree') expect(landHeight(flat, p, 0, place.id)).toBeGreaterThan(place.water.level);
      }
    }
  });

  it('name a ground colour that exists, everywhere', () => {
    for (const place of PLACES) for (let x = -310; x <= 310; x += 13) for (let y = -310; y <= 310; y += 13) {
      const c = place.cover({ x, y }, landHeight(flat, { x, y }, 0, place.id));
      expect(place.tones[c.a] && place.tones[c.b], place.id).toBeTruthy();
      for (const n of [c.mix, c.amount]) expect(n >= 0 && n <= 1, place.id).toBe(true);
    }
  });

  it('are green hills for older houses and for names it does not know', () => {
    expect(placeOf(undefined).id).toBe('hills');
    expect(placeOf('moon').id).toBe('hills');
  });

  it('are saved with the house', () => {
    const house = { ...createProject(), surroundings: 'beach' };
    expect(checkProject(JSON.parse(JSON.stringify(house))).surroundings).toBe('beach');
    expect(() => checkProject({ ...createProject(), surroundings: 3 })).toThrow(/surroundings/);
  });

  it('let you wade into the sea without going under', () => {
    const house = { ...createProject(), surroundings: 'beach' };
    const deep = walkerHeight(house, { x: 0, y: -120, floor: 0 }, flat);
    const { level } = placeOf('beach').water!;
    expect(deep).toBeLessThan(level);
    expect(deep + 1.62).toBeGreaterThan(level);
  });
});
