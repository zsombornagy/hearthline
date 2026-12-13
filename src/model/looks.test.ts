import { describe, expect, it } from 'vitest';
import { changePart, tidyLayout } from './looks';
import { checkProject, createProject } from './project';

describe('looks of furniture parts', () => {
  it('adds to what a part already has and leaves the others', () => {
    const a = changePart(undefined, 'legs', { color: '#ff0000' });
    const b = changePart(a, 'legs', { finish: 'metal' });
    expect(changePart(b, 'top', { finish: 'wood' })).toEqual({ legs: { color: '#ff0000', finish: 'metal' }, top: { finish: 'wood' } });
  });

  it('stores nothing once everything is original again', () => {
    const a = changePart(undefined, 'legs', { color: '#ff0000' });
    expect(changePart(a, 'legs', { color: undefined })).toBeUndefined();
  });

  it('keeps texture layouts tidy: rounded, within range, and nothing when as it comes', () => {
    expect(tidyLayout({ size: 1.004, turn: 360, shift: [1, 0], repeat: 'repeat' })).toBeUndefined();
    expect(tidyLayout({ size: 9, turn: -90.4, shift: [1.256, -0.25], repeat: 'once' })).toEqual({ size: 4, turn: 270, shift: [0.26, 0.75], repeat: 'once' });
    expect(tidyLayout({ size: 0.01 })).toEqual({ size: 0.25 });
    const a = changePart(undefined, 'seat', { layout: { size: 2 } });
    expect(a).toEqual({ seat: { layout: { size: 2 } } });
    expect(changePart(a, 'seat', { layout: { size: 1 } })).toBeUndefined();
  });

  it('is checked when a house is opened', () => {
    const house = (parts: unknown) => {
      const p = createProject();
      p.floors[0].items.push({ id: 'a', catalogId: 'sofa', x: 0, y: 0, rot: 0, elevation: 0, variant: 0, parts: parts as any });
      return () => checkProject(p);
    };
    expect(house({ legs: { color: '#ff0000' } })).not.toThrow();
    expect(house(undefined)).not.toThrow();
    expect(house({ legs: 'red' })).toThrow(/item \(parts\)/);
    expect(house({ legs: { color: 3 } })).toThrow(/item \(parts\)/);
    expect(house({ legs: { layout: { size: 2, turn: 90, shift: [0.5, 0], repeat: 'mirror' } } })).not.toThrow();
    expect(house({ legs: { layout: { repeat: 'clamp' } } })).toThrow(/item \(parts\)/);
    expect(house({ legs: { layout: { size: -1 } } })).toThrow(/item \(parts\)/);
    expect(house({ legs: { layout: { shift: [1] } } })).toThrow(/item \(parts\)/);
  });
});
