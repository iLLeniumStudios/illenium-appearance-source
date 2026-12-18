// Builds every variant in variants.json and assembles web/dist: the loader as index.html plus one folder per variant.
// Usage: bun scripts/build.js [variant ...]   (no names: all variants)
const { cpSync, existsSync, mkdirSync, rmSync } = require("fs");
const { spawnSync } = require("child_process");
const path = require("path");
const { DIST, LOADER, loadVariants } = require("./variants");

const ATTRIBUTION_FILES = ["LICENSE", "NOTICE"];

// Variant commands call `bun`; make sure the running one is found even when it is not on PATH
const env = { ...process.env };
const pathKey = Object.keys(env).find(key => key.toUpperCase() === "PATH") ?? "PATH";
env[pathKey] = [path.dirname(process.execPath), env[pathKey]].filter(Boolean).join(path.delimiter);

function run(command, cwd) {
  console.log(`[build] ${path.basename(cwd)}$ ${command}`);
  const result = spawnSync(command, { cwd, env, shell: true, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`"${command}" failed in ${cwd} (exit code ${result.status ?? result.signal})`);
  }
}

const requested = process.argv.slice(2);
const variants = loadVariants();
const selected = requested.length > 0 ? variants.filter(variant => requested.includes(variant.name)) : variants;

const unknown = requested.filter(name => !variants.some(variant => variant.name === name));
if (unknown.length > 0) {
  console.error(`[build] Unknown variant(s): ${unknown.join(", ")} (see variants.json)`);
  process.exit(1);
}

if (requested.length === 0) {
  // Full build: drop variants that were removed from variants.json
  rmSync(DIST, { recursive: true, force: true });
}
mkdirSync(DIST, { recursive: true });

for (const variant of selected) {
  if (variant.install) run(variant.install, variant.dir);
  run(variant.build, variant.dir);

  if (path.relative(variant.outputDir, variant.distDir) !== "") {
    rmSync(variant.distDir, { recursive: true, force: true });
    cpSync(variant.outputDir, variant.distDir, { recursive: true });
  }

  if (!existsSync(path.join(variant.distDir, "index.html"))) {
    throw new Error(`Variant "${variant.name}" built no index.html into ${variant.distDir}`);
  }

  // Ported variants carry their upstream licence and attribution: ship them with the bundle
  for (const file of ATTRIBUTION_FILES) {
    const source = path.join(variant.dir, file);
    if (existsSync(source)) cpSync(source, path.join(variant.distDir, file));
  }
}

cpSync(LOADER, path.join(DIST, "index.html"));
console.log(`[build] ${DIST}: loader + ${selected.map(variant => variant.name).join(", ")}`);
