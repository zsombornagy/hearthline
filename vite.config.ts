import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
})();

export default defineConfig({
  // Relative base so the build works on GitHub Pages under any repository name.
  base: './',
  plugins: [
    react(),
    // The loading screen shows the version before any script has arrived.
    { name: 'version-in-html', transformIndexHtml: (html) => html.replaceAll('%APP_VERSION%', version) },
  ],
  define: { __APP_VERSION__: JSON.stringify(version), __APP_COMMIT__: JSON.stringify(commit) },
  build: { chunkSizeWarningLimit: 1800 },
});
