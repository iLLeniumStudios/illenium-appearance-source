import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const contract = fileURLToPath(new URL('../../contract/src', import.meta.url));
// Pure modules shared with the default variant (English fallback locales, tattoo list and randomize semantics)
const reference = fileURLToPath(new URL('../../web/src', import.meta.url));

export default defineConfig({
  plugins: [svelte()],
  // Relative asset URLs: the page is served from web/dist/murderface/ behind the loader
  base: './',
  resolve: {
    alias: [
      { find: /^@illenium-appearance\/contract$/, replacement: `${contract}/index.ts` },
      { find: /^@illenium-appearance\/contract\/mock$/, replacement: `${contract}/mock/index.ts` },
      { find: /^@reference\/(.*)$/, replacement: `${reference}/$1` },
    ],
  },
  server: {
    fs: { allow: ['../..'] },
  },
  build: {
    // FiveM's NUI runs on CEF / Chromium 103
    target: 'chrome103',
    outDir: 'dist',
    emptyOutDir: true,
  },
});
