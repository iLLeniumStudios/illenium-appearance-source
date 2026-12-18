// Copies the assembled UI (web/dist: loader + every variant, built by `bun run build`) into the resource.
// Usage: bun release.js [path/to/illenium-appearance]   (`bun run release` builds first)
const { cpSync, existsSync, rmSync } = require("fs");
const path = require("path");
const { DIST, loadVariants } = require("./scripts/variants");

const RESOURCE_PATH = path.resolve(__dirname, process.argv[2] ?? "../illenium-appearance");
const UI_BUILD_DEST = path.join(RESOURCE_PATH, "web", "dist");

if (!existsSync(path.join(RESOURCE_PATH, "fxmanifest.lua"))) {
  console.error(`[illenium-appearance] ${RESOURCE_PATH} is not an illenium-appearance checkout (no fxmanifest.lua)`);
  process.exit(1);
}

const missing = [path.join(DIST, "index.html"), ...loadVariants().map(variant => path.join(variant.distDir, "index.html"))].filter(
  file => !existsSync(file),
);
if (missing.length > 0) {
  console.error(`[illenium-appearance] Missing ${missing.join(", ")}; run \`bun run build\` first`);
  process.exit(1);
}

rmSync(UI_BUILD_DEST, { recursive: true, force: true });
cpSync(DIST, UI_BUILD_DEST, { recursive: true });

console.log(`[illenium-appearance] Copied ${DIST} -> ${UI_BUILD_DEST}`);
