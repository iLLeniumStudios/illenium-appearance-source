// Copies the Illume design kit (tokens, stylesheet, fonts, React primitives) from the illenium framework's packages/ui
// into illume/, the self-contained MIT theme the UI builds on. illenium-appearance stays standalone: nothing imports the
// framework at build or run time; this script is the only link, run by hand when the kit changes.
//
// Usage: bun scripts/sync-illume.js [path/to/packages/ui] [--check]
//   default source: $ILLUME_SOURCE, else ../../iLLeniumRP/illenium-framework/packages/ui (next to this checkout)
//   --check: copy nothing; exit 1 when illume/ differs from the source (CI-friendly drift check)
//
// Copied: src/** (minus the game-client helpers src/client and the framework tunables src/tunables.ts, which need the
// private @illenium/lib) and locales/en.json. illume/LICENSE, package.json and SOURCE belong to this repo; SOURCE records
// the upstream commit of the last sync.
const { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } = require("fs");
const { spawnSync } = require("child_process");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const TARGET = path.join(ROOT, "illume");
const EXCLUDED = new Set(["src/client", "src/tunables.ts"]);
const COPIED = ["src", "locales/en.json"];
const PRIVATE_IMPORT = /from\s+["']@illenium\//;

const args = process.argv.slice(2);
const check = args.includes("--check");
const sourceArg = args.find(arg => !arg.startsWith("--"));
const SOURCE = path.resolve(
  sourceArg ?? process.env.ILLUME_SOURCE ?? path.join(ROOT, "..", "..", "iLLeniumRP", "illenium-framework", "packages", "ui"),
);

if (!existsSync(path.join(SOURCE, "src", "styles", "index.css"))) {
  console.error(`[illume] ${SOURCE} is not the design kit (no src/styles/index.css); pass the path to packages/ui`);
  process.exit(1);
}

/** Every file under `relative` (a file or folder of the kit), as kit-relative posix paths, minus the excluded ones */
function listFiles(base, relative) {
  const absolute = path.join(base, relative);
  if (!existsSync(absolute) || EXCLUDED.has(relative)) return [];
  if (!statSync(absolute).isDirectory()) return [relative];
  return readdirSync(absolute).flatMap(name => listFiles(base, `${relative}/${name}`));
}

const sourceFiles = COPIED.flatMap(entry => listFiles(SOURCE, entry)).sort();

for (const file of sourceFiles.filter(name => /\.tsx?$/.test(name))) {
  if (PRIVATE_IMPORT.test(readFileSync(path.join(SOURCE, file), "utf8"))) {
    console.error(`[illume] ${file} imports a private @illenium package; exclude it or make the kit file standalone`);
    process.exit(1);
  }
}

if (check) {
  const targetFiles = COPIED.flatMap(entry => listFiles(TARGET, entry)).sort();
  const differing = sourceFiles.filter(
    file => !existsSync(path.join(TARGET, file)) || !readFileSync(path.join(SOURCE, file)).equals(readFileSync(path.join(TARGET, file))),
  );
  const extra = targetFiles.filter(file => !sourceFiles.includes(file));
  if (differing.length > 0 || extra.length > 0) {
    for (const file of differing) console.error(`[illume] differs: ${file}`);
    for (const file of extra) console.error(`[illume] not in the kit: ${file}`);
    console.error("[illume] out of sync; run `bun run sync-illume`");
    process.exit(1);
  }
  console.log(`[illume] in sync with ${SOURCE} (${sourceFiles.length} files)`);
  process.exit(0);
}

for (const entry of COPIED) rmSync(path.join(TARGET, entry), { recursive: true, force: true });
for (const file of sourceFiles) {
  mkdirSync(path.dirname(path.join(TARGET, file)), { recursive: true });
  cpSync(path.join(SOURCE, file), path.join(TARGET, file));
}

const git = gitArgs => spawnSync("git", gitArgs, { cwd: SOURCE, encoding: "utf8" });
const commit = git(["log", "-1", "--format=%H", "--", "."]).stdout?.trim() || "unknown";
const dirty = (git(["status", "--porcelain", "--", "."]).stdout ?? "").trim() !== "";
writeFileSync(
  path.join(TARGET, "SOURCE"),
  `illenium-framework packages/ui ${commit}${dirty ? " (with uncommitted changes)" : ""}\nsynced ${new Date().toISOString().slice(0, 10)} by scripts/sync-illume.js\n`,
);

console.log(`[illume] copied ${sourceFiles.length} files from ${SOURCE} into ${TARGET}`);
