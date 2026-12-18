import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const contract = fileURLToPath(new URL('../contract/src', import.meta.url));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative asset URLs: the page is served from web/dist/default/ behind the loader
  base: './',
  resolve: {
    alias: [
      { find: /^@illenium-appearance\/contract$/, replacement: `${contract}/index.ts` },
      { find: /^@illenium-appearance\/contract\/mock$/, replacement: `${contract}/mock/index.ts` },
    ],
  },
  server: {
    fs: { allow: ['..'] },
  },
  build: {
    // FiveM's NUI runs on CEF / Chromium 103.
    target: 'chrome103',
    // This variant's folder in the assembled web/dist (scripts/build.js puts the loader next to it)
    outDir: 'dist/default',
    emptyOutDir: true,
  },
});
