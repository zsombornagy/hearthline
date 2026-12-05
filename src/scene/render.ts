/**
 * The scene is only redrawn when something changes, so an idle window costs
 * nothing. Anything that alters the picture calls `wake`.
 */
import { invalidate } from '@react-three/fiber';

export const pacing = { drawUntil: 0, shadowsUntil: 0 };

/** Keep drawing for `ms`; pass `shadows` when something that casts them moved. */
export function wake(ms = 250, shadows = false) {
  const until = performance.now() + ms;
  pacing.drawUntil = Math.max(pacing.drawUntil, until);
  if (shadows) pacing.shadowsUntil = Math.max(pacing.shadowsUntil, until);
  invalidate();
}

let capture: (() => string) | null = null;
export const registerCapture = (fn: (() => string) | null) => (capture = fn);
/** The current view as a PNG data URL. */
export const takePhoto = () => capture?.();
