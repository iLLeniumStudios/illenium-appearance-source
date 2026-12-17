import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    // FiveM's NUI runs on CEF / Chromium 103.
    target: 'chrome103',
  },
});
