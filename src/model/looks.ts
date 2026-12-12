/** Colours and finishes given to single parts of a piece of furniture. */
import type { Item, ItemLook, ItemPart } from './types';

/** Change one part's look. What is back to the original is dropped, so an untouched piece stores nothing. */
export function changePart(parts: Item['parts'], id: string, change: ItemPart): Item['parts'] {
  const { [id]: old, ...rest } = parts ?? {};
  const part = { ...old, ...change };
  const kept: ItemPart = {};
  if (part.color) kept.color = part.color;
  if (part.finish) kept.finish = part.finish;
  const next = Object.keys(kept).length ? { ...rest, [id]: kept } : rest;
  return Object.keys(next).length ? next : undefined;
}

/** What a copy of a piece takes over besides its ready-made colour; undefined when there is nothing. */
export const lookOf = ({ color, parts }: Item): ItemLook | undefined => (color || parts ? { color, parts } : undefined);
