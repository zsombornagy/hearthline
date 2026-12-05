import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { useStore } from '../store/store';
import { useGhost } from './ghost';
import { pacing, registerCapture, wake } from './render';

export function Pacer() {
  const { gl, advance, invalidate } = useThree();

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    registerCapture(() => {
      // Draw and read back in one task, so the buffer need not be preserved.
      advance(performance.now());
      return gl.domElement.toDataURL('image/png');
    });
    // Textures and sky maps arrive after the first frames.
    const manager = THREE.DefaultLoadingManager;
    manager.onLoad = () => wake(800, true);
    manager.onProgress = () => wake(200, true);
    const unsubscribe = [useStore.subscribe(() => wake(400, true)), useGhost.subscribe(() => wake(100))];
    wake(2500, true);
    return () => {
      unsubscribe.forEach((u) => u());
      registerCapture(null);
    };
  }, [gl, advance]);

  useFrame(() => {
    const now = performance.now();
    if (now < pacing.shadowsUntil) gl.shadowMap.needsUpdate = true;
    if (now < pacing.drawUntil) invalidate();
  });
  return null;
}
