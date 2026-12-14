/**
 * Where the person has moved the Inspector to and how big they made it, kept
 * in this browser. Missing values mean where the stylesheet puts it.
 *
 * The place is kept from the nearer side, so a panel left by the right edge
 * stays by the right edge in a wider or narrower window. It is kept from the
 * top, as the panel's height changes with what is selected. A window too
 * small for the saved place only moves or shrinks the panel on screen; the
 * saved place is untouched and comes back in a big enough window.
 */
import { create } from 'zustand';

export interface Place {
  /** Gap to the stage's left edge, or to its right edge when `fromRight`, in pixels. */
  x?: number;
  fromRight?: boolean;
  /** Gap to the stage's top, in pixels. */
  y?: number;
  /** Width and height in pixels. */
  w?: number;
  h?: number;
}

/** Smallest and largest sizes a panel can be made. */
export const PANEL_SIZE = { minW: 220, maxW: 640, minH: 140 };
/** How much of the panel stays on screen when it is pushed to an edge. */
export const GRABBABLE = 60;
const KEEP = GRABBABLE;
/** Space kept between the panel and the stage's edges when it must shrink. */
const MARGIN = 12;
const KEY = 'hearthline.inspectorPlace';

interface Size {
  w: number;
  h: number;
}

function load(): Place {
  try {
    const p = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}');
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
    const out: Place = { x: n(p.x), y: n(p.y), w: n(p.w), h: n(p.h), fromRight: p.fromRight === true };
    for (const k of Object.keys(out) as (keyof Place)[]) if (out[k] === undefined || out[k] === false) delete out[k];
    return out;
  } catch {
    return {};
  }
}

export const usePanelPlace = create<{ place: Place; set: (p: Place) => void; save: () => void; reset: () => void }>((set, get) => ({
  place: load(),
  set: (place) => set({ place }),
  save: () => globalThis.localStorage?.setItem(KEY, JSON.stringify(get().place)),
  reset: () => {
    globalThis.localStorage?.removeItem(KEY);
    set({ place: {} });
  },
}));

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));

/** A panel's left, top and width in pixels as dropped, kept from the nearer side. */
export function placeAt(left: number, top: number, w: number, stage: Size, size?: { w?: number; h?: number }): Place {
  const fromRight = left + w / 2 > stage.w / 2;
  return { x: Math.round(fromRight ? stage.w - left - w : left), y: Math.round(top), ...(fromRight ? { fromRight } : {}), ...size };
}

/**
 * Where and how big to draw the panel in a stage of this size: the saved size
 * shrunk to fit, and the saved place moved in so the panel can still be grabbed.
 * `natural` is the panel's width from the stylesheet. Undefined left and top
 * mean where the stylesheet puts it.
 */
export function shownPlace(p: Place, stage: Size, natural: number): { left?: number; top?: number; w?: number; h?: number } {
  const w = p.w === undefined ? undefined : clamp(p.w, PANEL_SIZE.minW, Math.min(PANEL_SIZE.maxW, stage.w - 2 * MARGIN));
  const h = p.h === undefined ? undefined : clamp(p.h, PANEL_SIZE.minH, stage.h - 2 * MARGIN);
  if (p.x === undefined || p.y === undefined) return { w, h };
  const width = w ?? natural;
  const left = clamp(p.fromRight ? stage.w - p.x - width : p.x, KEEP - width, stage.w - KEEP);
  const top = clamp(p.y, 0, stage.h - KEEP);
  return { left, top, w, h };
}
