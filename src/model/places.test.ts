import { describe, expect, it } from 'vitest';
import { supportHeight } from './ground';
import { grow, placeOf, PLACES } from './places';
import { checkProject, createProject } from './project';
import { drawnHeight, landHeight, outside, surroundLines } from './surround';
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

  it('keep the land under the water however deep the plot is dug at its edge', () => {
    let dug = createTerrain();
    for (let a = -half; a <= half; a++) for (const at of [{ x: a, y: -half }, { x: a, y: half }, { x: -half, y: a }, { x: half, y: a }]) dug = applyBrush(dug, at, 4, 'lower', 3);
    expect(terrainHeight(dug, { x: 0, y: -half })).toBe(-3);
    for (const place of PLACES) {
      if (!place.water) continue;
      for (let x = -100; x <= 100; x += 1.7) for (let y = -100; y <= 100; y += 1.7) {
        const p = { x, y };
        if (Math.max(Math.abs(x), Math.abs(y)) < half + 2) continue;
        // Dry land stays dry, and the bed of the water where it was. Drawn, the shoreline may shift a little.
        for (const [height, slack] of [[landHeight, 0.001], [drawnHeight, 0.15]] as const) {
          expect(height(dug, p, 0, place.id), `${place.id} at ${x}, ${y}`).toBeGreaterThan(Math.min(height(flat, p, 0, place.id), place.water.level) - slack);
        }
      }
    }
  });

  it('are walked on and furnished at the height they are drawn', () => {
    for (const id of ['desert', 'mountains', 'riverside']) {
      const house = { ...createProject(), surroundings: id };
      const lines = surroundLines(flat, placeOf(id).step).filter((x) => x > half && x < 110);
      for (let i = 1; i < lines.length; i++) for (let j = 1; j < lines.length; j++) {
        // Halfway along the edge two triangles share, the ground is halfway between its ends.
        const [x0, x1, y0, y1] = [lines[i - 1], lines[i], lines[j - 1], lines[j]];
        const drawn = (landHeight(flat, { x: x1, y: y0 }, 0, id) + landHeight(flat, { x: x0, y: y1 }, 0, id)) / 2;
        const p = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
        expect(walkerHeight(house, { ...p, floor: 0 }, flat), id).toBeCloseTo(drawn, 6);
        expect(supportHeight(house, 0, p, [], flat), id).toBeCloseTo(drawn, 6);
      }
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
