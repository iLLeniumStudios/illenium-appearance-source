import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const contract = fileURLToPath(new URL('../contract/src', import.meta.url));
const illume = fileURLToPath(new URL('../illume/src', import.meta.url));

/** Ships the Illume licence and the fonts' OFL notice next to the bundle (the resource redistributes both) */
const shipLicences = (): Plugin => ({
  name: 'ship-licences',
  generateBundle() {
    const licences = { 'licenses/illume-LICENSE.txt': '../illume/LICENSE', 'licenses/fonts-OFL.txt': '../illume/src/styles/fonts/OFL.txt' };
    for (const [fileName, source] of Object.entries(licences)) {
      this.emitFile({ type: 'asset', fileName, source: readFileSync(fileURLToPath(new URL(source, import.meta.url)), 'utf8') });
    }
  },
});

export default defineConfig({
  plugins: [react(), shipLicences()],
  // Relative asset URLs: the page is served from web/dist/default/ behind the loader
  base: './',
  resolve: {
    // illume/ sits outside this package: its react imports resolve from here
    dedupe: ['react', 'react-dom'],
    alias: [
      { find: /^@illenium-appearance\/contract$/, replacement: `${contract}/index.ts` },
      { find: /^@illenium-appearance\/contract\/mock$/, replacement: `${contract}/mock/index.ts` },
      // Illume, the design kit synced from the illenium framework (scripts/sync-illume.js); MIT, ships with this repo
      { find: /^@illume$/, replacement: `${illume}/index.ts` },
      { find: /^@illume\/styles\.css$/, replacement: `${illume}/styles/index.css` },
    ],
  },
  server: {
    fs: { allow: ['..'] },
  },
  build: {
    // FiveM's NUI runs on CEF / Chromium 103.
    target: 'chrome103',
    cssTarget: 'chrome103',
    // This variant's folder in the assembled web/dist (scripts/build.js puts the loader next to it)
    outDir: 'dist/default',
    emptyOutDir: true,
    // Fonts stay files (the kit bundles woff2); small images may inline
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'node',
  },
});
