import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const contract = fileURLToPath(new URL("../../contract/src", import.meta.url));

export default defineConfig({
  // Relative asset URLs: the page is served from web/dist/chase/ behind the loader
  base: "./",
  publicDir: "static",
  resolve: {
    alias: [
      { find: /^@illenium-appearance\/contract$/, replacement: `${contract}/index.ts` },
      { find: /^@illenium-appearance\/contract\/mock$/, replacement: `${contract}/mock/index.ts` },
    ],
  },
  server: {
    fs: { allow: ["../.."] },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // FiveM's NUI runs on CEF / Chromium 103
    target: "chrome103",
  },
});
