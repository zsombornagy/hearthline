/** Colours and finishes given to single parts of a piece of furniture. */
import type { Item, ItemLook, ItemPart, Layout } from './types';

/** The range of the size setting. */
export const LAYOUT_SIZE = { min: 0.25, max: 4 };

const round = (n: number, step: number) => Math.round(n / step) * step;
/** Shifts wrap round, as a whole repeat further looks the same. */
const wrap = (n: number) => {
  const r = round(((n % 1) + 1) % 1, 0.01);
  return r >= 1 ? 0 : Number(r.toFixed(2));
};

/**
 * A layout rounded to steps a person can see (a hundredth of the size, a
 * degree, a hundredth of a repeat), with what is as it comes left out;
 * undefined when nothing is left. Rounding keeps a slider drag from making a
 * new texture for every pixel.
 */
export function tidyLayout(l: Layout | undefined): Layout | undefined {
  if (!l) return undefined;
  const out: Layout = {};
  if (l.size !== undefined) {
    const size = Number(Math.min(LAYOUT_SIZE.max, Math.max(LAYOUT_SIZE.min, round(l.size, 0.01))).toFixed(2));
    if (size !== 1) out.size = size;
  }
  if (l.turn !== undefined) {
    const turn = ((Math.round(l.turn) % 360) + 360) % 360;
    if (turn) out.turn = turn;
  }
  if (l.shift) {
    const shift: [number, number] = [wrap(l.shift[0]), wrap(l.shift[1])];
    if (shift[0] || shift[1]) out.shift = shift;
  }
  if (l.repeat && l.repeat !== 'repeat') out.repeat = l.repeat;
  return Object.keys(out).length ? out : undefined;
}

/** A short key for a tidy layout, for caching what is made from it. */
export const layoutKey = (l: Layout) => `${l.size ?? 1}/${l.turn ?? 0}/${l.shift?.join(',') ?? '0,0'}/${l.repeat ?? 'repeat'}`;

/** Change one part's look. What is back to the original is dropped, so an untouched piece stores nothing. */
export function changePart(parts: Item['parts'], id: string, change: ItemPart): Item['parts'] {
  const { [id]: old, ...rest } = parts ?? {};
  const part = { ...old, ...change };
  const kept: ItemPart = {};
  if (part.color) kept.color = part.color;
  if (part.finish) kept.finish = part.finish;
  const layout = tidyLayout(part.layout);
  if (layout) kept.layout = layout;
  const next = Object.keys(kept).length ? { ...rest, [id]: kept } : rest;
  return Object.keys(next).length ? next : undefined;
}

/** What a copy of a piece takes over besides its ready-made colour; undefined when there is nothing. */
export const lookOf = ({ color, parts }: Item): ItemLook | undefined => (color || parts ? { color, parts } : undefined);
