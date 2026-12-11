/**
 * A small frame-rate readout, to find where the app gets slow. Toggle it with
 * the "Show frame rate" key (` by default). The scene only draws when
 * something changes, so "idle" is the normal state: a readout that stays
 * busy while nothing moves points at something redrawing for no reason.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { pacing } from './render';

/** How often the readout is refreshed, in milliseconds. */
const EVERY = 500;

export function Stats() {
  const gl = useThree((s) => s.gl);
  const box = useRef<HTMLDivElement | null>(null);
  const window = useRef({ start: performance.now(), frames: 0, slowest: 0, last: 0, calls: 0, triangles: 0 });

  useEffect(() => {
    const el = document.createElement('div');
    el.className = 'stats';
    el.textContent = 'idle';
    document.body.append(el);
    box.current = el;
    // HQ draws each frame in several passes, and three.js resets its counts on
    // every pass; count whole frames instead, resetting at the start of each.
    const autoReset = gl.info.autoReset;
    gl.info.autoReset = false;
    // The scene may not draw at all while idle, so refresh from a timer too.
    const timer = setInterval(() => report(performance.now()), EVERY);
    return () => {
      clearInterval(timer);
      el.remove();
      gl.info.autoReset = autoReset;
    };
  }, [gl]);

  const report = (now: number) => {
    const w = window.current;
    if (now - w.start < EVERY || !box.current) return;
    const seconds = (now - w.start) / 1000;
    box.current.textContent = w.frames
      ? `${Math.round(w.frames / seconds)} fps · slowest ${Math.round(w.slowest)} ms · ${w.calls} draws · ${Math.round(w.triangles / 1000)}k triangles${now < pacing.shadowsUntil ? ' · shadows' : ''}`
      : 'idle';
    Object.assign(w, { start: now, frames: 0, slowest: 0 });
  };

  useFrame(() => {
    const now = performance.now();
    const w = window.current;
    // Gaps longer than a quarter second are pauses between redraws, not slow frames.
    if (w.last && now - w.last < 250) w.slowest = Math.max(w.slowest, now - w.last);
    w.last = now;
    w.frames++;
    // Counts from the frame just drawn, shadow maps and effects included.
    w.calls = gl.info.render.calls;
    w.triangles = gl.info.render.triangles;
    gl.info.reset();
    report(now);
  });
  return null;
}
