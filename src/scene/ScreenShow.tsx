/**
 * Plays the screen animations (catalog/screens.ts) while walking near a
 * screen. It draws about twelve pictures a second and asks for one frame
 * each, so a TV playing in the corner does not keep the scene drawing flat out.
 */
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { drawScreens, SCREEN_ITEMS, setPlaying } from '../catalog/screens';
import { useStore } from '../store/store';
import { wake } from './render';

/** How close a screen must be, in metres, to play. */
const NEAR = 10;
const FRAME_MS = 80;

export function ScreenShow() {
  const walking = useStore((s) => s.view === 'walk');
  const get = useThree((s) => s.get);
  useEffect(() => {
    if (!walking) return;
    const start = performance.now();
    const timer = setInterval(() => {
      const { project, floorIndex } = useStore.getState();
      const eye = get().camera.position;
      const near = project.floors[floorIndex]?.items.some((i) => SCREEN_ITEMS.has(i.catalogId) && Math.hypot(i.x - eye.x, i.y - eye.z) < NEAR);
      setPlaying(!!near);
      if (!near) return;
      drawScreens((performance.now() - start) / 1000);
      wake(0);
    }, FRAME_MS);
    return () => {
      clearInterval(timer);
      setPlaying(false);
      wake();
    };
  }, [walking, get]);
  return null;
}
