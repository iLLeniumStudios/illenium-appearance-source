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
| `clothingItems` | `Config.ClothingItems.enabled` | Marks owned / free pieces, shows the per-piece cart and total in shops, "owned only" filter in the wardrobe, take-off buttons (see [Clothing items](#clothing-items)) | Sends `appearanceSettings.clothingItems` (the server enforces ownership and prices either way) |
| `outfitsInEditor` | `Config.OutfitsInEditor` | Outfit panel (when `config.components`): list, wear, save / overwrite (see [Outfits in the editor](#outfits-in-the-editor)) | Answers the outfit callbacks |
| `starterOutfits` | `Config.StarterOutfits.enabled` | Starter outfit list when `config.starterOutfits` (character creation) | Answers `appearance_get_starter_outfits`, applies starter outfits |
| `randomOutfit` | `Config.RandomOutfit.enabled` | "Random outfit" button (when `config.components` or `config.props`) posting `appearance_random_outfit` | Answers `appearance_random_outfit` |
| `faceImportExport` | `Config.FaceImportExport` | Face code export / import (freemode, `config.headBlend` and `config.faceFeatures`; see [Face codes](#face-codes)) | — (imports go through the change callbacks) |
| `cameraLight` | `Config.CameraLight` | Light toggle; initial state in `appearance_display.camera.light` | — (the light itself follows the config; without the toggle it stays on) |
| `cameraPoses` | `Config.CameraPoses` | Pose selector posting `appearance_set_pose`; initial pose in `appearance_display.camera.pose` | — |
| `cameraTurnPed` | `Config.CameraTurnPed` (and `Config.EnableOrbitCamera`) | Right-button drag turns the ped: `pedYaw` of `appearance_orbit_camera` | Applies `pedYaw` |
| `viewShift` | always | Panels beside the ped: `appearance_set_view` | Moves the camera sideways |
| `outfitFigures` | `Config.OutfitFigures.enabled` | Neighbouring outfits on live figures: `appearance_show_figures` | Puts them up beside the ped |
| `outfitRooms` | `Config.OutfitsInEditor` | Editor menus `outfits` and `locker`: `appearance_wear_outfit` | Opens outfit and clothing rooms in the editor instead of an ox_lib menu |
| `interface` | always | Menus, dialogs, notices, key hints and progress bars outside the editor (`contract/src/interface.ts`) | Uses the page instead of ox_lib, unless `Config.Interface` says `"ox_lib"` |
| `staffMode` | `Config.StaffMode` and the player's ace, in clothing stores | `appearance_staff_*` (illenium-appearance `docs/nui-api.md`, "Staff mode") | Lets staff choose the stock of the store and the arms of the tops |
| `thumbnails` | `Config.Thumbnails.enabled` | Clothing images from `appearanceSettings.thumbnails` (see [Thumbnails](#thumbnails)) | — |
| `cart`, `paymentAccounts`, `thumbnailApi`, `clothingNames`, `drafts`, `outfitManagement`, `outfitSharing`, `issuedOutfits` | see [NUI API 2](#nui-api-2) | | |
| `studio` | `Config.Thumbnails.studio.command` | The capture studio's staff panel (see [Capture studio](#capture-studio)) | `/appearancestudio` opens the panel (and takes the NUI focus) only when active |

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
| `get_theme_configuration` | — | `{ currentTheme: string, themes: Theme[], scale?: number }` | `Config.Theme` from `shared/theme.lua`. The 2.x UI reads the active theme's optional `illume` table (`IllumeTheme`: accent, light, radius, scale, fontScale, density, panelOpacity, animations); README "Look and theme". `scale`: size of the interface for this player (0.6-1.3), the one to use; `appearance_scale` tells a change. |
| `appearance_get_settings` | — | `{ appearanceSettings: AppearanceSettings }` | Ranges, blacklists, ped list, tattoos, clothing groups for the current ped and player. Call after `appearance_display`. |
| `appearance_get_data` | — | `{ config: CustomizationConfig, appearanceData: PedAppearance }` | Menu sections to show for this visit (`config`) and the current appearance. Lua waits 250 ms before answering. |

With `appearance_display.asynchronous` true, request settings first and data after; otherwise both in parallel.

### Camera and ped

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_set_camera` | `'default' \| 'head' \| 'body' \| 'bottom' \| 'current'` | `1` | Preset camera; `current` re-applies the active preset (ends a side rotation). A request made during a camera transition is applied when it ends (the latest one wins), so post every request, also for the preset the UI shows as active. |
| `appearance_rotate_camera` | `'left' \| 'right'` | `1` | Moves the camera to one side of the active preset. |
| `appearance_orbit_camera` | `{ yaw: number, height: number, zoom: number, pitch?: number, pedYaw?: number }` | `1` | Relative: degrees around the ped, metres up, wheel steps (positive = further), degrees of tilt (positive = from higher up, clamped to about -35°..+65°), degrees to turn the ped (positive = counter-clockwise; only with feature `cameraTurnPed`). Throttle (~30 Hz). Feature `orbitCamera`. |
| `appearance_set_view` | `{ shift: number }` | `1` | Moves the ped sideways on the screen by a share of its width (-0.15: 15 % to the left), kept through every preset and orbit until the editor closes. Feature `viewShift`. |
| `appearance_set_light` | `{ enabled: boolean }` | `1` | Key light on the ped for the rest of the visit. Feature `cameraLight`. |
| `appearance_set_pose` | `{ pose: 'none' \| 'idle' \| 'armsOut' \| 'handsUp' }` | `1` | `none` stands still, `idle` is the character creator's idle loop for the ped's gender. Kept through ped turns and model changes; ends with the visit. Feature `cameraPoses`. |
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

### Outfits in the editor

Outfits are applied to the ped like any other change: nothing is stored until `appearance_save` (or undone by
`appearance_exit`). Lua answers these only while its feature is active; ids are opaque strings Lua issued.

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_get_outfits` | — | `EditorOutfitList` = `{ outfits: { id, name, source: 'player' \| 'job' \| 'gang' }[], saved: number, max: number }` | Player outfits, then the job / gang outfits the player may wear, for the **current ped model**: fetch again after `appearance_change_model`. `saved` / `max`: player outfits stored (every model) / `Config.MaxOutfits`. Feature `outfitsInEditor`. |
| `appearance_apply_outfit` | `{ id: string }` | `{ appearanceSettings, appearanceData }` or `false` | Puts the outfit (an id from either list) on the ped: only the clothing sections this menu edits (`componentConfig` / `propConfig`, never the tracker slot), hair and makeup stored with it only when `config.headOverlays`. Replace both like `appearance_change_model` (the clothes toggles are all on again). `false`: unknown id or not allowed in this menu. Features `outfitsInEditor` / `starterOutfits`. |
| `appearance_save_outfit` | `{ name: string }` (new) or `{ id: string }` (overwrite a `player` outfit) | `SaveOutfitResponse` = `EditorOutfitList & { success: boolean, error?: 'limit' \| 'exists' \| 'invalid' \| 'failed' }` | Saves the clothes the ped **wears now** (read by Lua, never from the request) through the server's outfit validation; hair and makeup come from the stored appearance (`Config.OutfitsIncludeHairAndMakeup`). The answer carries the updated list. Clothes taken off with `appearance_remove_clothes` are missing from the ped, so offer saving only while every clothes toggle is on. Feature `outfitsInEditor`. |
| `appearance_wear_outfit` | `{ id: string }` | `boolean` | Menus `outfits` and `locker` only: closes the editor and puts the outfit on like the outfit menu does (the server checks it). `false`: unknown or locked. Feature `outfitRooms`. |
| `appearance_show_figures` | `{ figures: { place: number, id?: string, look?: { components, props } }[] }` | `{ figures: { place, x, y }[] }` | Stand-ins beside the ped wearing listed outfits, or a look the UI holds. `place`: -1 is the next to the left on the screen, 2 the second to the right. Answers where their feet are, as shares of the screen; ask again (same list) once the camera stands still. `[]` sends them away. Feature `outfitFigures`. |

In menu `locker` the list holds the work outfits of one job or gang after `{ id: 'own', source: 'own', name: '' }` (the
character's saved clothes). Work outfits carry `group`, `grade` and `gradeLabel`; those above the player's grade are
`locked`: named, without clothes, never worn.
| `appearance_get_starter_outfits` | — | `{ outfits: EditorOutfit[] }` (`source` `'starter'`) | Outfits admins picked (`/starteroutfits`) for the current ped model; empty unless `config.starterOutfits`. Fetch again after `appearance_change_model`. Feature `starterOutfits`. |
| `appearance_random_outfit` | — | `{ appearanceSettings, appearanceData }` | Random legs, shoes, undershirt and top, and with a chance a hat and glasses (`Config.RandomOutfit`): only sections open in this menu, blacklist / whitelist respected, the tracker slot untouched; arms follow the top when `Config.AutoArms` is on. Replace both (the clothes toggles are all on again). Feature `randomOutfit`. |

### Closing

| Callback | Request | Response | Notes |
| --- | --- | --- | --- |
| `appearance_save` | `PedAppearance` (complete, current) | `1` | Closes the menu and saves; the server validates and charges the store price. Expect `appearance_hide`. |
| `appearance_exit` | — | `1` | Closes without saving: Lua restores the previous appearance and refunds tattoos paid this visit. Only offer it when `config.enableExit` is true. |

## Messages

| Type | Payload | Notes |
| --- | --- | --- |
| `appearance_display` | `{ asynchronous: boolean, camera?: { light: boolean, pose: CameraPose }, features?: Partial<Record<UIFeature, boolean>>, api?: 2, menu?: EditorMenu, draft?: { savedAt: number }, light?: 'day' | 'night' }` | Open the menu: NUI focus is on. Fetch settings and data, then render. Never stay invisible while holding focus (e.g. fall back to English locales). `camera`: state of the camera extras at open. `api`, `menu`, `draft`, `light` (game clock at open; an Illume theme with light "auto" follows it): [NUI API 2](#nui-api-2). |
| `appearance_hide` | `{}` | The menu closed (save or exit). Reset state; the next `appearance_display` starts a new visit. |
| `appearance_scale` | `{ scale: number }` | The size of the interface changed (`get_theme_configuration`'s `scale`), also while a menu is open. |
| `appearance_key` | `{ key: string }` | A controller button, as the `KeyboardEvent.key` that does the same (`Config.EditorController`) |

## NUI API 2

The 2.x resource adds callbacks for the cart and payment account, the thumbnail API, crash-safe drafts and outfit
management; the resource's `docs/nui-api.md` describes them and [`contract/src/api2.ts`](../contract/src/api2.ts) types
them (`NuiCallbacksV2`, part of `NuiCallbacks`). `appearance_display.api` is `2` on such a resource; without it, use only
the 6.x contract above. The server prices, owns and permits: a UI shows `appearance_get_cart`'s quote, never its own sum.

UI strings of the 2.x UI travel in `Locales.ui` (`UiStrings`); a server locale without them keeps the UI's bundled English.

## Face codes

With feature `faceImportExport` the UI offers the head of a freemode ped as a JSON string to copy, and imports one
pasted back. `createFaceCode(appearance)` / `parseFaceCode(text, appearanceSettings)` in the contract
([`face.ts`](../contract/src/face.ts)) read and write the shared format, so codes move between variants:

```json
{ "version": 1, "model": "mp_f_freemode_01", "headBlend": { … }, "faceFeatures": { … }, "headOverlays": { … },
  "hair": { "style": 0, "color": 0, "highlight": 0, "texture": 0 }, "eyeColor": 0 }
```

`parseFaceCode` rejects text that is not a version 1 code (`json`, `version`), misses a value (`shape`) or has one
outside the current settings' ranges or the hair blacklist (`range`); it keeps only keys the settings know. Import
applies the code through the normal change callbacks, so blacklists and the server's save validation still apply:
head blend and face features always (the feature is only offered with `config.headBlend` and `config.faceFeatures`),
head overlays, hair and eye colour only when `config.headOverlays`. Correct the hair texture from the settings
`appearance_change_hair` returns, as for any style change.

## Thumbnails

With feature `thumbnails`, `appearanceSettings.thumbnails` (from `appearance_get_settings` and `appearance_change_model`)
holds URL templates for the current ped: `{ component: string, prop: string, perTexture: boolean }`. It is absent for
peds without an image set (only the freemode peds have one) and when the server has thumbnails off.

Lua already substituted `{resource}`, `{gender}` (`male` / `female`) and `{type}`; the UI substitutes per item:

| Token | Value |
| --- | --- |
| `{id}` | Component id (0-11) or prop id (0-7) |
| `{drawable}` | Drawable (props: no image for `-1`) |
| `{texture}` | Texture, or `0` when `perTexture` is false |
| `{textureSuffix}` | `""` for texture 0, else `_<texture>` (uz_AutoShot file names) |

`thumbnailUrl(settings, kind, id, drawable, texture)` in the contract does this. UIs must:

- fall back to the text / number view of an item whose image fails to load (missing files are normal: images may
  only exist for some drawables);
- load lazily and render long lists in batches (a slot can have hundreds of drawables);
- keep the steppers working without images.

## Clothing items

With feature `clothingItems`, every clothing piece (a drawable + texture of a component or prop) is an inventory item.
Worn pieces are on the ped, the rest is in the inventory. `appearanceSettings.clothingItems` (from
`appearance_get_settings` and `appearance_change_model`) describes the current ped model; it is absent when the
feature is off or the model has no clothing items (then nothing changes for the UI). No callback or message is added:
the UI keeps posting the usual changes and `appearance_save`, and the server decides what is kept and charged.

| Field | Type | Meaning |
| --- | --- | --- |
| `mode` | `'shop' \| 'wardrobe' \| 'free'` | `shop`: pieces not owned are bought on save; `wardrobe`: only owned and free pieces are kept on save, others revert; `free`: character creation / ped menu, nothing is required or charged |
| `basePrice` | `number` | Shop: charged once on save on top of the pieces (the store price); 0 elsewhere |
| `prices` | `{ kind, id, price }[]` | Price of a new piece per slot (`kind`: `'component'` / `'prop'`, `id`: component / prop id); missing slots cost 0 |
| `owned` | `{ kind, id, drawable, texture, label, count, worn }[]` | Pieces the character owns for this model: `worn` on the ped, `count` copies in the inventory. Drawables are already resolved for this client (addon collections) |
| `free` | `{ kind, id, all, drawables, takeOff? }[]` | Pieces that never need an item: `all` = the whole slot (the arms), else `drawables` in any texture. Props: `-1` (no prop) is always free. `takeOff`: drawable that "take off" puts on (props: `-1`) |

The contract's helpers implement the rules the server applies; UIs should use them rather than re-deriving them:

- `clothingPieceStatus(settings, piece)`: `free`, `worn`, `owned` (in the inventory: taken out on save), `buy` (shop)
  or `missing` (wardrobe: reverts on save). Show it on the selected drawable (badge) and, where a variant lists drawables,
  on each entry.
- `clothingCart(settings, initialAppearance, currentAppearance)`: the changed slots that need an item and the `total`
  saving charges (`basePrice` + bought pieces). Shops show it before saving (default UI: a panel at the end of the menu
  and the save confirmation). `initialAppearance` is the `appearanceData` of `appearance_get_data`; after a model change every
  piece of the new model counts (as on the server, which compares with the character's stored look of that model).
- `ownedClothingDrawables(settings, kind, id)` / `ownedClothingTextures(...)`: what the wardrobe's "owned only" filter
  steps through (like a clothing group). Keep blacklists / whitelists: skip drawables the slot's `blacklist` forbids.
- Take off: post `appearance_change_component` with the slot's `takeOff` drawable (texture 0), or
  `appearance_change_prop` with drawable `-1`. On save, the server returns the removed piece to the inventory.

Hide all of it when the feature is `false` or `clothingItems` is absent. Prices are informational: the server recomputes
them, refuses a purchase the player cannot pay and re-applies the stored look when it keeps less than was submitted.

## Capture studio

Staff-only panel of the capture studio (illenium-appearance `docs/capture-studio.md`, `client/studio.lua`; types in
`contract/src/studio.ts`). Lua sends `studio_open` (`{ resource, armsAccept, screenshot, running, progress? }`) with
the NUI focus and `studio_hide`; during a run `studio_progress` before every piece and `studio_run_end` with the
summary. The panel works outside the editor (no `appearance_display`); Escape posts `studio_close`.

- Run: `studio_run` `{ scope, gender?, steps, pieces? }` → `{ ok } | { error }` (a locale key); `studio_pause`
  `{ paused }`, `studio_stop`.
- Review: `studio_review_open` (the live stand-in in the studio), `studio_review_list` → items (`arms`, `glove`,
  `family`, `layering`, `piece`, with `image` = a path inside the resource: `https://cfx-nui-<resource>/<image>`),
  `studio_review_show` (puts an item on the stand-in; answers the arms drawable count), `studio_review_arms`
  `{ drawable, texture }` (live arms; answers the texture count), `studio_review_resolve` (a decision), and
  `studio_review_close` when the review is left.
- Results: `studio_results` (per slot images / empty / not loaded / scaled; arms, gloves and layering counts),
  `studio_reprocess` → `{ changed }`.

## Mock NUI

[`contract/src/mock`](../contract/src/mock) stands in for the game in a browser: `installMockNui()` patches `fetch` for
`https://<resource>/…`, defines `GetParentResourceName`, answers every callback above with data captured from a running
server ([`data.json`](../contract/src/mock/data.json)) and exposes `window.__NUI_MOCK__` (`display()`, `hide()`,
`send()`, `calls`, `uiReady`, `features()`). Its `display()` negotiates features like Lua does.

- Variant dev server: install it before rendering, behind a dev-only dynamic import (see `web/src/main.tsx`).
- Built pages: `bun run serve` serves `web/dist` with the mock injected into every page; `bun run smoke` drives it.
- `installMockNui({ thumbnails })` sets `appearanceSettings.thumbnails` (default: inline SVG placeholders for components,
  missing images for props to exercise the fallback; `null` for none). `display()` sends `camera: { light: true, pose: 'none' }`.
- `installMockNui({ clothingItems })` sets `appearanceSettings.clothingItems` while the feature is negotiated (default:
  by `menu`: `shop` in clothing stores, `wardrobe` in wardrobes, else `free`; `null`: the feature is off, a classic paid
  store). Built pages take
  `?mockClothingItems=shop|wardrobe|free|off`.
- NUI API 2: `installMockNui({ menu, draft, accounts, api2 })` opens that editor (its sections follow the resource's
  menus), plays the server for the quote (per-piece prices, owned / blocked / missing lines), serves thumbnail pages (with per-piece prices in clothing stores) with
  placeholder garments (every 9th drawable without one) and answers outfit management. `api2: false` answers like 6.x.
- `realistic` (default true) gives the captured settings in-game shapes (slot sizes, 64-colour palettes, slider bounds,
  sample tattoos); `scene: 'bright' | 'dark'` puts the reference's noon-snow or night-city backdrop behind the page for
  screenshots; `theme` sets the active theme's `illume` table. `mockOptionsFromUrl()` reads all of these from `mock*`
  query parameters (`contract/src/mock/browser.ts` lists them).
