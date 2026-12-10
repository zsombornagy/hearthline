import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { useStore, type State } from '../store/store';
import { useGhost } from './ghost';
import { pacing, registerCapture, wake } from './render';

/**
 * Whether a store change can move what casts shadows: the house, which floors
 * and walls show, or the shadow quality. Selection, tools, hints and the
 * like only need the picture redrawn.
 */
const castsShadows = (now: State, before: State) =>
  now.project !== before.project ||
  now.floorIndex !== before.floorIndex ||
  now.view !== before.view ||
  now.wallMode !== before.wallMode ||
  now.exterior !== before.exterior ||
  now.quality !== before.quality;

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
    manager.onLoad = () => wake(800, true);
    manager.onProgress = () => wake(200, true);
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

  useFrame(() => {
    const now = performance.now();
    if (now < pacing.shadowsUntil) gl.shadowMap.needsUpdate = true;
    if (now < pacing.drawUntil) invalidate();
  });
  return null;
}
