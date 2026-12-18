// Reads variants.json: the UI variants `bun run build` builds and ships (see README "Adding a UI variant")
const { readFileSync } = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
// Assembled UI: loader at DIST/index.html, each variant in DIST/<name>/; release.js copies it into the resource
const DIST = path.join(ROOT, "web", "dist");
const LOADER = path.join(ROOT, "loader", "index.html");
const NAME_PATTERN = /^[\w-]+$/;

function loadVariants() {
  const { variants } = JSON.parse(readFileSync(path.join(ROOT, "variants.json"), "utf8"));
  const names = new Set();

  return variants.map(variant => {
    for (const key of ["name", "path", "build", "output"]) {
      if (typeof variant[key] !== "string" || variant[key] === "") {
        throw new Error(`variants.json: variant ${JSON.stringify(variant.name)} needs a "${key}" string`);
      }
    }
    if (!NAME_PATTERN.test(variant.name)) {
      throw new Error(`variants.json: variant name "${variant.name}" may only use letters, digits, _ and -`);
    }
    if (names.has(variant.name)) {
      throw new Error(`variants.json: duplicate variant "${variant.name}"`);
    }
    names.add(variant.name);

    return {
      ...variant,
      dir: path.resolve(ROOT, variant.path),
      outputDir: path.resolve(ROOT, variant.output),
      distDir: path.join(DIST, variant.name),
    };
  });
}

module.exports = { ROOT, DIST, LOADER, loadVariants };
