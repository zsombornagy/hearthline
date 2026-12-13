import { createRoot } from 'react-dom/client';
import { loadManifest } from './materials/materials';
import './ui/styles.css';

loadManifest().then(async () => {
  // Imported afterwards so downloaded textures are known before anything is built.
  const { App } = await import('./App');
  const { boot } = await import('./library/session');
  const { takeThumbnail, wake } = await import('./scene/render');
  const { whenPictureLoads } = await import('./materials/pictures');
  whenPictureLoads(() => wake(300));
  await boot({ thumbnail: () => takeThumbnail() });
  // Before the first drawing, so furniture shows its pictures from the start.
  const { loadPictures } = await import('./library/myPictures');
  await loadPictures().catch(() => undefined);
  createRoot(document.getElementById('root')!).render(<App />);
});
