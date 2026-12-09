import { createRoot } from 'react-dom/client';
import { loadManifest } from './materials/materials';
import './ui/styles.css';

loadManifest().then(async () => {
  // Imported afterwards so downloaded textures are known before anything is built.
  const { App } = await import('./App');
  const { boot } = await import('./library/session');
  const { takeThumbnail } = await import('./scene/render');
  await boot({ thumbnail: () => takeThumbnail() });
  createRoot(document.getElementById('root')!).render(<App />);
});
