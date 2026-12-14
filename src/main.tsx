import * as THREE from 'three';
import { createRoot } from 'react-dom/client';
import { loadManifest } from './materials/materials';
import './ui/styles.css';

/** The loading screen in index.html. */
declare global {
  interface Window {
    hearthlineBoot?: {
      step(at: number, upTo: number, label?: string): void;
      done(): void;
      fail(message: string): void;
    };
  }
}
const screen = window.hearthlineBoot;

/** The longest the loading screen waits for textures before showing the house anyway. */
const TEXTURE_WAIT_MS = 12000;

/** Resolves once the textures asked for so far have arrived, or after a while. */
function texturesLoaded(onProgress: (share: number) => void) {
  return new Promise<void>((resolve) => {
    const manager = THREE.DefaultLoadingManager;
    const { onStart: beforeStart, onLoad: before, onProgress: beforeProgress } = manager;
    let pending = false;
    const finish = () => {
      clearTimeout(timer);
      if (manager.onLoad === onLoad) manager.onLoad = before;
      if (manager.onProgress === progress) manager.onProgress = beforeProgress;
      if (manager.onStart === started) manager.onStart = beforeStart;
      resolve();
    };
    const onLoad = () => {
      before?.();
      finish();
    };
    const progress = (url: string, loaded: number, total: number) => {
      beforeProgress?.(url, loaded, total);
      pending = loaded < total;
      onProgress(total ? loaded / total : 1);
    };
    const started = (url: string, loaded: number, total: number) => {
      beforeStart?.(url, loaded, total);
      pending = true;
    };
    manager.onStart = started;
    manager.onLoad = onLoad;
    manager.onProgress = progress;
    const timer = setTimeout(finish, TEXTURE_WAIT_MS);
    // Nothing started loading within the first frames: there is nothing to wait for.
    setTimeout(() => !pending && finish(), 1500);
  });
}

async function start() {
  screen?.step(0.3, 0.4, 'Loading textures list…');
  await loadManifest();
  // Imported afterwards so downloaded textures are known before anything is built.
  screen?.step(0.35, 0.8, 'Loading the builder…');
  let parts = 0;
  const part = <T,>(p: Promise<T>) =>
    p.then((m) => {
      parts++;
      screen?.step(0.35 + parts * 0.1, 0.8);
      return m;
    });
  const [{ App }, { boot }, { takeThumbnail, wake }, { whenPictureLoads }, { loadPictures }] = await Promise.all([
    part(import('./App')),
    part(import('./library/session')),
    part(import('./scene/render')),
    part(import('./materials/pictures')),
    part(import('./library/myPictures')),
  ]);
  whenPictureLoads(() => wake(300));
  screen?.step(0.82, 0.88, 'Opening your house…');
  await boot({ thumbnail: () => takeThumbnail() });
  // Before the first drawing, so furniture shows its pictures from the start.
  await loadPictures().catch(() => undefined);
  screen?.step(0.88, 0.9, 'Loading textures…');
  const textures = texturesLoaded((share) => screen?.step(0.88 + share * 0.11, 0.99));
  createRoot(document.getElementById('root')!).render(<App />);
  await textures;
  screen?.done();
}

start().catch((e: unknown) => {
  screen?.fail(e instanceof Error ? e.message : String(e));
  throw e;
});
