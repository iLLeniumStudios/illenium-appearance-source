# illenium-appearance-source

UI Source for illenium-appearance. NO SUPPORT IS PROVIDED FOR THIS. You're on your own if you run into UI issues

## Layout

| Path | What |
| --- | --- |
| `web/` | The `default` UI variant (React), the reference implementation of the NUI contract |
| `variants/chase/` | The `chase` UI variant (vanilla TypeScript): card galleries with search, keyboard shortcuts, session cost. `bun run dev` there for its dev server |
| `variants/murderface/` | The `murderface` UI variant (Svelte 5): glass side panel, drawable grids with optional thumbnails, tattoo search, outfit manager. `bun run dev` there for its dev server, `bun run check` for its type check |
| `loader/index.html` | The resource's `ui_page`: asks Lua which variant the server uses and opens it |
| `contract/` | NUI contract shared by all variants: TypeScript types, the mock NUI and its captured data |
| `docs/nui-contract.md` | Every NUI callback and message, and the feature negotiation |
| `variants.json` | The variants `bun run build` builds and ships |
| `scripts/` | Build, mock server and smoke test |

The server picks one variant for everyone: `Config.UI` in the resource's `shared/config.lua`, or the replicated convar
`setr illenium-appearance:ui <variant>` in server.cfg.

## Building

Requires [Bun](https://bun.sh).

```sh
bun run build    # builds every variant and assembles web/dist: loader index.html + web/dist/<variant>/
bun run build -- default   # rebuild only the listed variants (keeps the others in web/dist)
bun run release  # builds, then copies web/dist into ../illenium-appearance/web/dist
bun run release -- path/to/illenium-appearance  # custom checkout location
bun run test     # unit tests of the default variant
bun run lint     # lint of the default variant
```

For the dev server, run `bun run start` in `web/`: the mock NUI answers every callback and opens the menu. Use
`bun run build`, not `bun build` (that is Bun's own bundler).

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
   `import.meta.env.DEV` (see `web/src/index.tsx`).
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

## Credits

- [fivem-appearance](https://github.com/pedr0fontoura/fivem-appearance)
- `chase` variant: ported from [chase5m/illenium-appearance](https://github.com/chase5m/illenium-appearance) by chase5m
  (chasedevelopments), MIT; see `variants/chase/LICENSE` and `variants/chase/NOTICE`
- `murderface` variant: ported from [fruitmob/murderface-appearance](https://github.com/fruitmob/murderface-appearance) by
  fruitmob, MIT; see `variants/murderface/LICENSE` and `variants/murderface/NOTICE`
