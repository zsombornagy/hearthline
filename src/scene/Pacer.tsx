import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { qualityChosen, useStore, type State } from '../store/store';
import { useGhost } from './ghost';
import { pacing, registerCapture, wake } from './render';

/**
 * Whether a store change can move what casts shadows: the house, which floors
 * and walls show, or the shadow quality. Selection, tools, hints and the
 * like only need the picture redrawn.
 */
const castsShadows = (now: State, before: State) =>
  (now.project !== before.project && !onlyGround(now.project, before.project)) ||
  now.floorIndex !== before.floorIndex ||
  now.view !== before.view ||
  now.wallMode !== before.wallMode ||
  now.exterior !== before.exterior ||
  now.quality !== before.quality;

/**
 * A brush stroke changes nothing but the ground, which only receives shadows.
 * Redrawing them on every step of a stroke made the garden tools crawl on slow
 * machines; they are redrawn once when the stroke ends.
 */
function onlyGround(now: State['project'], before: State['project']) {
  if (now.terrain === before.terrain) return false;
  const keys = Object.keys(now) as (keyof State['project'])[];
  return keys.every((k) => k === 'terrain' || now[k] === before[k]);
}

/**
 * A slow computer starts in the faster look. While the high quality is the
 * default nobody chose, gaps between frames drawn back to back are sampled;
 * if most are slower than about 12 a second, the quality drops once and says
 * so. Choosing a quality with the HQ button, either way, ends the check.
 */
const SLOW_FRAME = 1 / 12;
const SAMPLES = 40;
const SETTLE_MS = 6000;
const samples: number[] = [];
const started = performance.now();
let watching = true;
/** Whether the last frame asked for the next one straight away. */
let backToBack = false;
function watchSpeed(delta: number) {
  const timed = backToBack;
  backToBack = performance.now() < pacing.drawUntil;
  if (!watching || !timed) return;
  const s = useStore.getState();
  if (s.quality !== 'high' || qualityChosen()) {
    watching = false;
    return;
  }
  // Skip loading and shader preparation.
  if (performance.now() - started < SETTLE_MS) return;
  samples.push(delta);
  if (samples.length < SAMPLES) return;
  const median = samples.sort((a, b) => a - b)[SAMPLES >> 1];
  samples.length = 0;
  if (median < SLOW_FRAME) return;
  watching = false;
  s.set({ quality: 'low', message: 'This computer was drawing slowly, so Hearthline switched to the faster look. Press HQ to switch back.' });
}

export function Pacer() {
  const { gl, advance, invalidate } = useThree();

  useEffect(() => {
    const autoUpdate = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    registerCapture(() => {
      // Draw and read back in one task, so the buffer need not be preserved.
      advance(performance.now());
      return gl.domElement;
    });
    // Textures and sky maps arrive after the first frames.
    const manager = THREE.DefaultLoadingManager;
    const { onLoad, onProgress } = manager;
    // Passed on as well, for the loading screen.
    manager.onLoad = () => {
      onLoad?.();
      wake(800, true);
    };
    manager.onProgress = (url, loaded, total) => {
      onProgress?.(url, loaded, total);
      wake(200, true);
    };
    const unsubscribe = [
      useStore.subscribe((now, before) => (castsShadows(now, before) ? wake(400, true) : wake(100))),
      useGhost.subscribe(() => wake(100)),
    ];
    wake(2500, true);
    // Undo everything above, so nothing is left pointing at this renderer.
    return () => {
      unsubscribe.forEach((u) => u());
      registerCapture(null);
      manager.onLoad = onLoad;
      manager.onProgress = onProgress;
      gl.shadowMap.autoUpdate = autoUpdate;
    };
  }, [gl, advance]);

  useFrame((_, delta) => {
    watchSpeed(delta);
    const now = performance.now();
    if (now < pacing.shadowsUntil) gl.shadowMap.needsUpdate = true;
    if (now < pacing.drawUntil) invalidate();
  });
  return null;
}
