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

/** Draws a frame and returns the canvas; read it in the same task, as the buffer is not preserved. */
let capture: (() => HTMLCanvasElement) | null = null;
export const registerCapture = (fn: (() => HTMLCanvasElement) | null) => (capture = fn);
/** The current view as a PNG data URL. */
export const takePhoto = () => capture?.().toDataURL('image/png');

/** The current view cropped to `width` × `height`, as a small JPEG data URL. */
export function takeThumbnail(width = 320, height = 200) {
  const source = capture?.();
  if (!source?.width || !source.height) return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  const scale = Math.max(width / source.width, height / source.height);
  const w = width / scale;
  const h = height / scale;
  ctx.drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.72);
}
