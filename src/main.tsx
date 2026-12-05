import { createRoot } from 'react-dom/client';
import { loadManifest } from './materials/materials';
import './ui/styles.css';

loadManifest().then(async () => {
  // Imported afterwards so downloaded textures are known before anything is built.
  const { App } = await import('./App');
  createRoot(document.getElementById('root')!).render(<App />);
});
