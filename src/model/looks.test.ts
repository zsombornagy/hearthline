import { describe, expect, it } from 'vitest';
import { changePart } from './looks';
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
  });
});
