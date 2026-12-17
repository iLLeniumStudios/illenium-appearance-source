const { cpSync, existsSync, rmSync } = require("fs");
const path = require("path");

const UI_BUILD_SRC = path.resolve(__dirname, "web", "dist");
const RESOURCE_PATH = path.resolve(__dirname, process.argv[2] ?? "../illenium-appearance");
const UI_BUILD_DEST = path.join(RESOURCE_PATH, "web", "dist");

if (!existsSync(path.join(RESOURCE_PATH, "fxmanifest.lua"))) {
  console.error(`[illenium-appearance] ${RESOURCE_PATH} is not an illenium-appearance checkout (no fxmanifest.lua)`);
  process.exit(1);
}

rmSync(UI_BUILD_DEST, { recursive: true, force: true });
cpSync(UI_BUILD_SRC, UI_BUILD_DEST, { recursive: true });

console.log(`[illenium-appearance] Copied ${UI_BUILD_SRC} -> ${UI_BUILD_DEST}`);
