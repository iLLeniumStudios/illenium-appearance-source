// Serves an assembled web/dist with the mock NUI injected into every page, so the loader and each variant run in a
// plain browser as they would in the game (callbacks answered with captured data, see contract/src/mock).
// Usage: bun scripts/serve.js [dist dir] [--port 5180]
//   then open http://localhost:5180/index.html?mockVariant=<variant>&mockDisplay=1
const { existsSync, statSync } = require("fs");
const path = require("path");
const { DIST, ROOT } = require("./variants");

const MOCK_PATH = "/__mock-nui.js";
const MOCK_ENTRY = path.join(ROOT, "contract", "src", "mock", "browser.ts");

async function buildMockScript() {
  const result = await Bun.build({ entrypoints: [MOCK_ENTRY], format: "iife", target: "browser" });
  if (!result.success) {
    throw new AggregateError(result.logs, "Building the mock NUI failed");
  }
  return result.outputs[0].text();
}

// The mock must patch fetch before any page script runs: first thing in <head>
function injectMock(html) {
  const tag = `<script src="${MOCK_PATH}"></script>`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, match => match + tag) : tag + html;
}

async function startServer({ root = DIST, port = 0 } = {}) {
  const dist = path.resolve(root);
  if (!existsSync(path.join(dist, "index.html"))) {
    throw new Error(`${dist} has no index.html; run \`bun run build\` first`);
  }
  const mockScript = await buildMockScript();

  return Bun.serve({
    port,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === MOCK_PATH) {
        return new Response(mockScript, { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
      }

      let file = path.join(dist, decodeURIComponent(pathname));
      if (path.relative(dist, file).startsWith("..")) return new Response("Forbidden", { status: 403 });
      if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
      if (!existsSync(file)) return new Response("Not found", { status: 404 });

      if (file.endsWith(".html")) {
        const html = await Bun.file(file).text();
        return new Response(injectMock(html), { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
      return new Response(Bun.file(file));
    },
  });
}

module.exports = { startServer };

if (require.main === module) {
  const args = process.argv.slice(2);
  const portIndex = args.indexOf("--port");
  const port = portIndex >= 0 ? Number(args.splice(portIndex, 2)[1]) : 5180;

  startServer({ root: args[0] ?? DIST, port }).then(server => {
    console.log(`Serving ${path.resolve(args[0] ?? DIST)} with the mock NUI`);
    console.log(`  ${server.url}index.html?mockVariant=default&mockDisplay=1`);
  });
}
