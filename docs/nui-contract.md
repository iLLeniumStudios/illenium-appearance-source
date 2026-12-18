# NUI contract

Every UI variant of illenium-appearance talks to the game through the same NUI callbacks and messages. This document
is the reference; the TypeScript types in [`contract/src`](../contract/src) (`NuiCallbacks`, `NuiMessages`, the
appearance types) describe the same shapes and are what variants should import. The Lua side lives in the resource:
`game/nui.lua` (callbacks), `game/ui.lua` (variant selection, feature negotiation) and
`client.startPlayerCustomization` / `client.exitPlayerCustomization` in `game/customization.lua` (messages).

A change to any callback or message must update this file, `contract/src/nui.ts` and every variant.

## Page layout and loading

The resource's `ui_page` is `web/dist/index.html`, a static loader (source: [`loader/index.html`](../loader/index.html)).
It posts `appearance_get_ui`, then replaces itself with `web/dist/<variant>/index.html`. Lua picks the variant from the
replicated convar `illenium-appearance:ui` (`setr illenium-appearance:ui <variant>`), else `Config.UI`; a variant whose
`web/dist/<variant>/index.html` is not in the resource falls back to `default` with a warning in the client console.
When `appearance_get_ui` does not answer after 6 attempts (about 8 s with back-off), the loader opens `default`.

The variant runs in the same NUI frame as the loader, so `SendNuiMessage` reaches it and NUI focus is unaffected.
Asset URLs inside a variant must be relative (Vite: `base: './'`), because the page is served from a subfolder.

## Transport

- **Callbacks** (UI → Lua): `fetch('https://<resource>/<name>', { method: 'POST', body: JSON.stringify(request) })`;
  the response body is JSON. `<resource>` is `GetParentResourceName()`; pages are served from
  `https://cfx-nui-<resource>/`, so `location.hostname` minus `cfx-nui-` is the same name
  (`getResourceName()` / `nuiCallbackUrl()` in the contract do this). Lua answers callbacks it only acknowledges with `1`.
- **Messages** (Lua → UI): `SendNuiMessage(json.encode({ type = ..., payload = ... }))` dispatches a `message` event on
  `window` with `event.data = { type, payload }`.
- Lua tables encode to JSON objects, except that an empty table encodes as `[]`: treat empty arrays and objects alike
  (for example `appearanceSettings.tattoos.items` and `appearanceData.tattoos`).

## Features

Optional capabilities are negotiated so a variant never shows something the server disabled and Lua never relies on
something a variant does not implement.

| Feature | Server switch | What the UI does | What Lua does only when active |
| --- | --- | --- | --- |
| `orbitCamera` | `Config.EnableOrbitCamera` | Drag / wheel on the empty screen area posts `appearance_orbit_camera` | — |
| `randomize` | `Config.EnableRandomize` | "Randomize appearance" button (freemode, whole head editable) | — |
| `clothingGroups` | `Config.ClothingGroups` not empty | Shows `appearanceSettings.clothingGroups` sections | — |
| `autoArms` | `Config.AutoArms` | Applies `linkedComponents` from `appearance_change_component` | Switches the arms with a new top |
| `pedsInClothingShops` | `Config.EnablePedsInClothingShops` | Informational; `config.ped` of `appearance_get_data` decides per menu | — |
| `clothingItems` | (later) clothing as inventory items | Reserved | Reserved |
| `outfitsInEditor` | (later) outfits inside the editor | Reserved | Reserved |

1. The variant reports what it implements once its message handlers are registered: `appearance_ui_ready`.
2. Each `appearance_display` carries `features`: every server feature mapped to `true` when the server enables it
   **and** the variant reported it, else `false`.
3. The UI hides what is `false`. A payload without `features` comes from a resource that predates negotiation: treat
   every feature as enabled (`isFeatureEnabled()` in the contract).

A variant that never calls `appearance_ui_ready` still opens (Lua waits at most 10 s for it once per page load before
the first menu), but every feature stays inactive.

## Callbacks

Requests and responses below are JSON. `—` means the request body is `{}` and ignored.

### Loading and setup

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_get_ui` | — | `{ variant: string }` | Loader only. Resets the variant's ready state (the page reloaded). |
| `appearance_ui_ready` | `{ variant: string, version: string, features: UIFeature[] }` | `1` | Call once after the message handlers are registered. Unknown feature names are ignored. |
| `appearance_get_locales` | — | `Locales` | UI strings for the server's `illenium-appearance:locale` convar, English-merged. Retry on failure; fall back to bundled English. |
| `get_theme_configuration` | — | `{ currentTheme: string, themes: Theme[] }` | `Config.Theme` from `shared/theme.lua`. |
| `appearance_get_settings` | — | `{ appearanceSettings: AppearanceSettings }` | Ranges, blacklists, ped list, tattoos, clothing groups for the current ped and player. Call after `appearance_display`. |
| `appearance_get_data` | — | `{ config: CustomizationConfig, appearanceData: PedAppearance }` | Menu sections to show for this visit (`config`) and the current appearance. Lua waits 250 ms before answering. |

With `appearance_display.asynchronous` true, request settings first and data after; otherwise both in parallel.

### Camera and ped

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_set_camera` | `'default' \| 'head' \| 'body' \| 'bottom' \| 'current'` | `1` | Preset camera; `current` re-applies the active preset (ends a side rotation). |
| `appearance_rotate_camera` | `'left' \| 'right'` | `1` | Moves the camera to one side of the active preset. |
| `appearance_orbit_camera` | `{ yaw: number, height: number, zoom: number }` | `1` | Relative: degrees around the ped, metres up, wheel steps (positive = further). Throttle (~30 Hz). Feature `orbitCamera`. |
| `appearance_turn_around` | — | `1` | Turns the ped 180°. |
| `rotate_left` / `rotate_right` | — | `1` | Turns the ped 10° (default UI: `a` / `d` keys outside text inputs). |

### Appearance changes

Changes apply to the ped immediately; nothing is stored until `appearance_save`.

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_change_model` | model name `string` | `{ appearanceSettings, appearanceData }` | Replace both: every range depends on the model. |
| `appearance_change_component` | `PedComponent` | `ComponentSettings & { linkedComponents?: { component: PedComponent, settings: ComponentSettings }[] }` | Settings for the component's new drawable. `linkedComponents`: other components the game changed with it (arms for a top, feature `autoArms`); apply them to the UI state. `collection` / `localIndex` / `collectionDrawable` in the request are ignored. |
| `appearance_change_prop` | `PedProp` | `PropSettings` | Drawable `-1` removes the prop. |
| `appearance_change_hair` | `PedHair` | `HairSettings` | Texture range depends on the style. |
| `appearance_change_head_blend` | `PedHeadBlend` (complete) | `1` | |
| `appearance_change_face_feature` | `PedFaceFeatures` (complete) | `1` | |
| `appearance_change_head_overlay` | `PedHeadOverlays` (complete) | `1` | |
| `appearance_change_eye_color` | `number` | `1` | |

Texture blacklists depend on the drawable: when the settings returned for a new drawable blacklist the current texture,
pick an allowed one and post the change again.

### Tattoos

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_apply_tattoo` | `{ tattoo: Tattoo, updatedTattoos: TattooList }` or a `TattooList` | `boolean` | With `tattoo`: a purchase; with `Config.ChargePerTattoo` the server charges it once per visit and the answer is `false` when the player cannot pay (keep the previous list). A plain list (hair fade) is applied free and answers `true`. |
| `appearance_preview_tattoo` | `{ data: TattooList, tattoo: Tattoo }` | `1` | Shows `tattoo` on top of `data` until the next change. |
| `appearance_delete_tattoo` | `TattooList` | `1` | The complete list without the removed tattoo(s). |

### Clothes toggles

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_remove_clothes` | `'head' \| 'body' \| 'bottom'` | `1` | Takes that part off temporarily (with animation). |
| `appearance_wear_clothes` | `{ data: PedAppearance, key: 'head' \| 'body' \| 'bottom' }` | `1` | Puts that part of `data` back on. |

### Closing

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_save` | `PedAppearance` (complete, current) | `1` | Closes the menu and saves; the server validates and charges the store price. Expect `appearance_hide`. |
| `appearance_exit` | — | `1` | Closes without saving: Lua restores the previous appearance and refunds tattoos paid this visit. Only offer it when `config.enableExit` is true. |

## Messages

| Type | Payload | Notes |
| --- | --- | --- |
| `appearance_display` | `{ asynchronous: boolean, features?: Partial<Record<UIFeature, boolean>> }` | Open the menu: NUI focus is on. Fetch settings and data, then render. Never stay invisible while holding focus (e.g. fall back to English locales). |
| `appearance_hide` | `{}` | The menu closed (save or exit). Reset state; the next `appearance_display` starts a new visit. |

## Mock NUI

[`contract/src/mock`](../contract/src/mock) stands in for the game in a browser: `installMockNui()` patches `fetch` for
`https://<resource>/…`, defines `GetParentResourceName`, answers every callback above with data captured from a running
server ([`data.json`](../contract/src/mock/data.json)) and exposes `window.__NUI_MOCK__` (`display()`, `hide()`,
`send()`, `calls`, `uiReady`, `features()`). Its `display()` negotiates features like Lua does.

- Variant dev server: install it before rendering, behind a dev-only dynamic import (see `web/src/index.tsx`).
- Built pages: `bun run serve` serves `web/dist` with the mock injected into every page; `bun run smoke` drives it.
