// Smoke test: serves the assembled web/dist with the mock NUI and opens every variant through the loader in a headless
// Chromium (Chrome / Edge, or CHROME_PATH). Per variant it checks that the loader opened web/dist/<variant>/, that the
// variant reported appearance_ui_ready, and that an appearance_display message posted after load renders the main menu.
// Also checks the loader falls back to "default" when appearance_get_ui never answers. Screenshots go to smoke-output/.
// Usage: bun scripts/smoke.js [dist dir]   (default web/dist; pass ../illenium-appearance/web/dist to test a release)
const { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("fs");
const { spawn } = require("child_process");
const os = require("os");
const path = require("path");
const { DIST, ROOT, loadVariants } = require("./variants");
const { startServer } = require("./serve");

const OUTPUT = path.join(ROOT, "smoke-output");
const STEP_TIMEOUT_MS = 15000;
// Locale strings a variant's main menu shows (paths into appearance_get_locales); variants.json "smoke.localeKeys" overrides
const DEFAULT_LOCALE_KEYS = ["ped.title", "headBlend.title", "components.title", "props.title"];
const MOCK_DATA = JSON.parse(readFileSync(path.join(ROOT, "contract", "src", "mock", "data.json"), "utf8"));

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
  ];
  return candidates.find(candidate => candidate && existsSync(candidate));
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitFor(description, check, timeout = STEP_TIMEOUT_MS) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${description}`);
    await sleep(100);
  }
}

// Minimal Chrome DevTools Protocol client over the browser websocket (flattened target sessions)
class Cdp {
  constructor(url) {
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = [];
    this.socket = new WebSocket(url);
    this.socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.id !== undefined) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
        else resolve(message.result);
      } else {
        for (const listener of this.listeners) listener(message);
      }
    };
  }

  open() {
    return new Promise((resolve, reject) => {
      this.socket.onopen = resolve;
      this.socket.onerror = reject;
    });
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  close() {
    this.socket.close();
  }
}

async function launchBrowser(executable) {
  const profile = mkdtempSync(path.join(os.tmpdir(), "illenium-smoke-"));
  const child = spawn(
    executable,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--window-size=1920,1080",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  const portFile = path.join(profile, "DevToolsActivePort");
  const [port, browserPath] = await waitFor("the browser's DevTools port", () => {
    // The browser may still be writing the file (EBUSY on Windows, or only the port line so far)
    try {
      const lines = readFileSync(portFile, "utf8").split(/\r?\n/);
      return lines[0] && lines[1] ? lines : undefined;
    } catch {
      return undefined;
    }
  });
  const cdp = new Cdp(`ws://127.0.0.1:${port}${browserPath}`);
  await cdp.open();

  return {
    cdp,
    async close() {
      await cdp.send("Browser.close").catch(() => {});
      cdp.close();
      child.kill();
      await sleep(500);
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch (error) {
        // Windows: a browser child process may still hold the profile; a leftover temp folder must not fail the run
        console.warn(`[smoke] could not remove ${profile}: ${error.code ?? error.message}`);
      }
    },
  };
}

async function openPage(cdp, url) {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const errors = [];

  cdp.listeners.push(message => {
    if (message.sessionId !== sessionId) return;
    if (message.method === "Runtime.exceptionThrown") {
      const { exceptionDetails } = message.params;
      errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
  });

  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, sessionId);
  await cdp.send("Page.navigate", { url }, sessionId);

  const evaluate = async expression => {
    const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, sessionId);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };

  return {
    errors,
    // A navigation can destroy the context mid-evaluation; treat that as "not yet"
    evaluate: expression => evaluate(expression).catch(() => undefined),
    async screenshot(file) {
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }, sessionId);
      writeFileSync(file, Buffer.from(data, "base64"));
    },
    close: () => cdp.send("Target.closeTarget", { targetId }),
  };
}

const localeText = key => key.split(".").reduce((value, part) => value?.[part], MOCK_DATA.appearance_get_locales);

async function smokeVariant(cdp, baseUrl, variant) {
  const page = await openPage(cdp, `${baseUrl}index.html?mockVariant=${encodeURIComponent(variant.name)}`);
  try {
    const variantPath = `/${variant.name}/index.html`;
    await waitFor(`the loader to open ${variantPath}`, () => page.evaluate(`location.pathname === ${JSON.stringify(variantPath)}`));

    const answers = await page.evaluate(`sessionStorage.getItem('illenium-appearance:mock:getUiAnswers')`);
    if (answers === null) throw new Error("the loader never received an appearance_get_ui answer");

    const ready = await waitFor("appearance_ui_ready", () => page.evaluate("window.__NUI_MOCK__?.uiReady"));
    if (ready.variant !== variant.name) throw new Error(`appearance_ui_ready reported variant "${ready.variant}"`);

    // Posted from outside the page after it loaded, the way SendNuiMessage reaches the NUI frame
    await page.evaluate(
      "window.postMessage({ type: 'appearance_display', payload: { asynchronous: false, features: window.__NUI_MOCK__.features() } }, '*')",
    );

    const expected = (variant.smoke?.localeKeys ?? DEFAULT_LOCALE_KEYS).map(localeText);
    await waitFor(`the main menu (${expected.join(", ")})`, () =>
      // Case-insensitive: innerText applies CSS text-transform (uppercase headings)
      page.evaluate(`(() => { const text = document.body.innerText.toLowerCase(); return ${JSON.stringify(expected)}.every(s => text.includes(s.toLowerCase())); })()`),
    );
    await sleep(500); // let entry animations settle for the screenshot

    const screenshot = path.join(OUTPUT, `${variant.name}.png`);
    await page.screenshot(screenshot);
    if (page.errors.length > 0) throw new Error(`uncaught errors:\n  ${page.errors.join("\n  ")}`);

    return `features ${ready.features.join(", ") || "(none)"}; v${ready.version}; ${path.relative(ROOT, screenshot)}`;
  } finally {
    await page.close();
  }
}

async function smokeLoaderFallback(cdp, baseUrl) {
  const page = await openPage(cdp, `${baseUrl}index.html?mockVariant=missing&mockGetUi=fail`);
  try {
    // Six attempts with back-off (about 8 s) before giving up
    await waitFor("the loader to fall back to /default/index.html", () => page.evaluate("location.pathname === '/default/index.html'"), 20000);
    return "appearance_get_ui failing -> default";
  } finally {
    await page.close();
  }
}

async function main() {
  const dist = path.resolve(process.argv[2] ?? DIST);
  const executable = findBrowser();
  if (!executable) {
    console.error("No Chrome / Edge found (set CHROME_PATH). See README \"Smoke testing\" for the manual procedure.");
    process.exit(2);
  }

  mkdirSync(OUTPUT, { recursive: true });
  const server = await startServer({ root: dist });
  const browser = await launchBrowser(executable);
  const variants = loadVariants();
  const results = [];

  try {
    for (const variant of variants) {
      if (!existsSync(path.join(dist, variant.name, "index.html"))) {
        results.push({ name: variant.name, ok: false, detail: `not built into ${dist}` });
        continue;
      }
      try {
        results.push({ name: variant.name, ok: true, detail: await smokeVariant(browser.cdp, server.url.href, variant) });
      } catch (error) {
        results.push({ name: variant.name, ok: false, detail: error.message });
      }
    }
    try {
      results.push({ name: "loader fallback", ok: true, detail: await smokeLoaderFallback(browser.cdp, server.url.href) });
    } catch (error) {
      results.push({ name: "loader fallback", ok: false, detail: error.message });
    }
  } finally {
    await browser.close();
    server.stop(true);
  }

  for (const { name, ok, detail } of results) console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
  process.exit(results.every(result => result.ok) ? 0 : 1);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
