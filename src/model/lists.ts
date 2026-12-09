/** Edits to lists of things with ids, which is how a house stores almost everything. */

/** The list with the entry `id` changed by a patch or a function. */
export function updateById<T extends { id: string }>(list: T[], id: string, change: Partial<T> | ((x: T) => T)): T[] {
  return list.map((x) => (x.id !== id ? x : typeof change === 'function' ? change(x) : { ...x, ...change }));
}

export const withoutId = <T extends { id: string }>(list: T[], id: string): T[] => list.filter((x) => x.id !== id);
