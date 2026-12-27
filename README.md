# illenium-appearance-source

UI Source for illenium-appearance. NO SUPPORT IS PROVIDED FOR THIS. You're on your own if you run into UI issues

## Layout

| Path | What |
| --- | --- |
| `web/` | The UI (React, variant `default`): character creator, clothing stores, barber, surgeon, tattoo parlour, wardrobe and outfits, on NUI API 2 |
| `variants/classic/` | The UI of 6.x (React, variant `classic`), kept for servers that prefer it; bug fixes only |
| `illume/` | Illume, the illenium design kit (tokens, stylesheet, fonts, React primitives) the UI is built from; MIT, self-contained, synced by `scripts/sync-illume.js` |
| `loader/index.html` | The resource's `ui_page`: asks Lua which variant the server uses and opens it |
| `contract/` | NUI contract: TypeScript types (6.x contract and NUI API 2), the mock NUI and its captured data |
| `docs/nui-contract.md` | Every NUI callback and message, and the feature negotiation |
| `variants.json` | The variants `bun run build` builds and ships |
| `scripts/` | Build, mock server, smoke test, Illume sync |

The server picks one variant for everyone: `Config.UI` in the resource's `shared/config.lua`, or the replicated convar
`setr illenium-appearance:ui <variant>` in server.cfg. This repository ships `default` and `classic`; a server can add its own
(see [Adding a UI variant](#adding-a-ui-variant)).

## Building

Requires [Bun](https://bun.sh).

```sh
bun run build    # builds every variant and assembles web/dist: loader index.html + web/dist/<variant>/
bun run build -- default   # rebuild only the listed variants (keeps the others in web/dist)
bun run release  # builds, then copies web/dist into ../illenium-appearance/web/dist
bun run release -- path/to/illenium-appearance  # custom checkout location
bun run test     # unit tests of the UI
bun run lint     # lint of the UI
```

For the dev server, run `bun run start` in `web/`: the mock NUI answers every callback and opens the menu. Query
parameters pick what it shows: `?mockMenu=creation|clothing|barber|tattoo|surgeon|wardrobe|pedMenu|outfits|locker`, `?mockDraft=1`
(a restored draft), `?mockScene=bright|dark` (a game-like backdrop for screenshots), `?mockLight=day|night`,
`?mockAccent=<hex>`, `?mockScale=0.8` (size of the interface), `?mockApi=6` (a 6.x resource), `?mockThumbnails=off` (no pictures),
`?mockClothingItems=shop|wardrobe|free|off` (clothes as items), `?mockAmount=none|some|many` (outfits and owned pieces),
`?mockLatency=<ms>` and `?mockFail=<callback>,…` (slow and failing answers). Use `bun run build`, not `bun build` (that is Bun's own bundler).

## Look and theme

The UI uses Illume, the design language of the illenium framework: translucent square panels, monochrome at rest, one
neon accent only where the player acts (focus, selection, the window key tab). The kit lives in `illume/` under the MIT
licence with its OFL fonts (`illume/src/styles/fonts/OFL.txt`); nothing is loaded from the network or from the framework
at run time. Both licences ship with the build (`web/dist/default/licenses/`).

Servers retheme it from the resource's `shared/theme.lua` without rebuilding: give the active theme an `illume` table.
Every key is optional; a missing or invalid one keeps the default.

```lua
Config.Theme = {
    currentTheme = "illume",
    themes = {
        {
            id = "illume",
            illume = {
                accent = "#9d86ff",     -- neon accent, #rrggbb (default violet)
                light = "auto",         -- "day" raises the plates for bright scenes, "night", or "auto" (game clock)
                radius = 4,             -- window corner radius, 0-8 px
                scale = 1,              -- size of the whole interface, 0.6-1.3
                fontScale = 1,          -- 0.8-1.5
                density = "comfortable", -- "compact" | "comfortable" | "spacious"
                panelOpacity = 0.7,     -- window face opacity, 0.5-1
                animations = true,      -- false: 120 ms fades only
            },
        },
    },
}
```

The 6.x theme keys (`primaryBackground`, `fontFamily`, ...) only style older UIs.

On a server with illenium-framework the resource sends the framework's interface size (`ui.scale`, or the player's own)
instead of `scale`, also while the menu is open.

### Syncing Illume

`illume/` is a copy of the framework's `packages/ui` (we own both). After the kit changes:

```sh
bun run sync-illume                       # copies ../../iLLeniumRP/illenium-framework/packages/ui into illume/
bun run sync-illume -- path/to/packages/ui
bun run sync-illume -- --check            # exit 1 when illume/ differs from the kit (no copy)
```

It copies `src/` (minus the framework-only `src/client` and `src/tunables.ts`) and `locales/en.json`, refuses kit files
that import a private `@illenium/*` package, and records the upstream commit in `illume/SOURCE`. `illume/LICENSE`
and `illume/package.json` belong to this repository. Rebuild and smoke test after a sync. The interface size
(`src/screen.ts`, `theme.scale`) was taken over by hand, with 1 as its default where the framework has 0.8: keep that.

## Adding a UI variant

1. Put the variant's source in its own folder (for example `variants/<name>/`). Any framework and package manager works.
2. Implement the [NUI contract](docs/nui-contract.md): the same callback names and message types as `default`. Import
   the types from `contract/src` (see the alias in `web/vite.config.ts` and `web/tsconfig.json`) and post
   `appearance_ui_ready` with the variant name and the optional features it implements.
3. Build with relative asset URLs (Vite: `base: './'`), targeting Chromium 103 (FiveM's CEF).
4. Register it in `variants.json`:

   ```json
   {
     "name": "<name>",
     "description": "What it looks like",
     "path": "variants/<name>",
     "install": "bun install",
     "build": "bun run build",
     "output": "variants/<name>/dist"
   }
   ```

   `name` is the folder in `web/dist` and the value of `Config.UI` (letters, digits, `_`, `-`). `install` (optional) and
   `build` run in `path`; `output` (relative to this repo) is copied to `web/dist/<name>/` unless it already is that
   folder. Optional `"smoke": { "localeKeys": ["ped.title", ...] }` lists the locale strings whose text proves the
   main menu rendered (default: the ped, inheritance, clothes and props section titles).
5. Use the mock in its dev server: `installMockNui({ autoDisplay: true })` from `contract/src/mock` behind
   `import.meta.env.DEV` (see `web/src/main.tsx`).
6. `bun run build && bun run smoke`, then `bun run release`. The resource's fxmanifest `files` already covers
   `web/dist/<any variant>/` html, js, css, json, images and fonts; other file types need a new glob there.

## Smoke testing

`bun run smoke` serves `web/dist` with the mock NUI injected into every page and opens each variant through the loader
in headless Chrome or Edge (`CHROME_PATH` to pick another Chromium). For each variant it checks that the loader opened
`web/dist/<variant>/`, that the variant posted `appearance_ui_ready`, and that an `appearance_display` message posted
after load renders the main menu. It also checks the loader falls back to `default` when `appearance_get_ui` fails.
Screenshots go to `smoke-output/`. `bun run smoke -- ../illenium-appearance/web/dist` tests a release.

Manually (or without a local Chromium): `bun run serve`, then open
`http://localhost:5180/index.html?mockVariant=<variant>&mockDisplay=1`. The page should end up on
`/<variant>/index.html` showing the menu; `window.__NUI_MOCK__` in the console sends messages (`display()`, `hide()`)
and lists the callbacks posted (`calls`). `mockGetUi=fail` makes `appearance_get_ui` fail (expect `default` after ~8 s).
The `mock*` parameters of the dev server work here too (`contract/src/mock/browser.ts` lists them).

## Credits

- [fivem-appearance](https://github.com/pedr0fontoura/fivem-appearance)
- Fonts: [Barlow](https://github.com/jpt/barlow) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), SIL Open
  Font License 1.1 (`illume/src/styles/fonts/OFL.txt`)
