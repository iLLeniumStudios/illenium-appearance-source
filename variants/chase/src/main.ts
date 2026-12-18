// Chase variant: card galleries with search, keyboard shortcuts and a session cost, ported from
// chase5m/illenium-appearance (MIT, chasedevelopments) onto the shared NUI contract (docs/nui-contract.md).
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "./icons.css";
import "./style.css";

import {
  CAMERA_POSES,
  clothingCart,
  clothingPieceStatus,
  clothingSlotPrice,
  clothingSlotRule,
  createFaceCode,
  isFeatureEnabled,
  isFreeClothingPiece,
  ownedClothingDrawables,
  ownedClothingTextures,
  parseFaceCode,
  thumbnailUrl,
  type AppearanceSettings,
  type AppearanceUpdate,
  type CameraKey,
  type CameraPose,
  type ChangeComponentResult,
  type ClothesKey,
  type ClothingGroupSettings,
  type ClothingItemsSettings,
  type ClothingPieceKind,
  type ClothingPieceStatus,
  type ComponentSettings,
  type CustomizationConfig,
  type DisplayPayload,
  type EditorOutfit,
  type EditorOutfitList,
  type Locales,
  type PedAppearance,
  type PedHair,
  type PedHeadOverlays,
  type PedHeadOverlayValue,
  type PropSettings,
  type Tattoo,
  type TattooList,
  type UIFeature,
  type UIFeatureFlags,
} from "@illenium-appearance/contract";
import { version } from "../package.json";
import {
  allowedTexture,
  BLEND_ICONS,
  BLEND_KEYS,
  blendLabels,
  COMPONENTS,
  FACE_FEATURES,
  FACE_OVERLAYS,
  featureLabel,
  HAIR_OVERLAYS,
  OVERLAY_ICONS,
  PROPS,
  SECOND_COLOR_OVERLAYS,
  TABS,
  tabLabel,
  TRACKER_COMPONENT,
  values,
  type BlendSection,
  type TabId,
} from "./catalog";
import FALLBACK_LOCALES from "./locales";
import { post } from "./nui";
import { bindOrbit } from "./orbit";
import { randomizeAppearance } from "./randomize";
import { FADE_ZONE, previewOf, withFade, withoutTattoo, withoutTattoos, withTattoo } from "./tattoos";
import { applyTheme } from "./theme";
import { AppearanceUpdates } from "./updates";

const VARIANT = "chase";

// Optional features this variant implements (docs/nui-contract.md "Features")
const SUPPORTED_FEATURES: UIFeature[] = [
  "orbitCamera",
  "randomize",
  "clothingGroups",
  "autoArms",
  "pedsInClothingShops",
  "clothingItems",
  "outfitsInEditor",
  "starterOutfits",
  "randomOutfit",
  "faceImportExport",
  "cameraLight",
  "cameraPoses",
  "cameraTurnPed",
  "thumbnails",
];

// Galleries render this many cards, then the next batch when the list end scrolls into view
const BATCH = 96;
const LOCALES_MAX_ATTEMPTS = 4;
const FREEMODE = ["mp_m_freemode_01", "mp_f_freemode_01"];

type Modal = "" | "save" | "exit" | "face";
type Rail = [key: string, label: string, icon: string][];

/** Card of a gallery: `key` is "<kind>:<value>" for choose() */
interface Card {
  key: string;
  label: string;
  selected?: boolean;
  current?: boolean;
  icon?: string;
  image?: string;
  badge?: string;
  badgeClass?: string;
}

/** The component or prop a clothing section edits */
interface Slot {
  kind: ClothingPieceKind;
  id: number;
  value: { drawable: number; texture: number };
  limits: ComponentSettings | PropSettings;
  label: string;
  icon: string;
  group?: ClothingGroupSettings;
}

const root = document.querySelector<HTMLDivElement>("#app")!;

let locales: Locales | undefined;
let features: UIFeatureFlags | undefined;
let config: CustomizationConfig | undefined;
let appearance: PedAppearance | undefined;
/** The look the visit started with (clothing items cart) */
let initial: PedAppearance | undefined;
let settings: AppearanceSettings | undefined;

let tab: TabId = "ped",
  section = "",
  parent = "",
  query = "",
  selectedOnly = false,
  ownedOnly = false,
  limit = BATCH,
  busy = false,
  visible = false,
  error = "",
  notice = "",
  modal: Modal = "",
  generation = 0,
  resetScroll = false;

let camera: CameraKey = "default",
  rotation: "left" | "right" | undefined,
  light = true,
  pose: CameraPose = "none";
let clothes: Record<ClothesKey, boolean> = { head: false, body: false, bottom: false };
/** Tattoo picked in the gallery: previewed on the ped until applied */
let tattoo: { name: string; opacity: number } | undefined;

/** wornOutfit: the outfit the clothes still equal (selected card); updateTarget: the player outfit applied last, which
 * "update" overwrites even after pieces changed */
let outfits: EditorOutfitList | undefined,
  starterOutfits: EditorOutfit[] = [],
  wornOutfit = "",
  updateTarget = "",
  outfitName = "";
let faceCode = { mode: "export" as "export" | "import", text: "" };

let queue = createUpdates();
/** Thumbnail URLs that failed to load: not requested again on later renders */
const failedImages = new Set<string>();

const L = () => locales ?? FALLBACK_LOCALES;
const enabled = (feature: UIFeature) => isFeatureEnabled(features, feature);
const isFreemode = () => !!appearance && FREEMODE.includes(appearance.model);
const isMale = () => appearance?.model === "mp_m_freemode_01";
const format = (template: string, ...args: (string | number)[]) => {
  let index = 0;
  return template.replace(/%d|%s/g, () => String(args[index++] ?? ""));
};
// Lua encodes empty tables as []: treat them as empty objects
const asList = (list: TattooList | unknown[] | undefined): TattooList =>
  !list || Array.isArray(list) ? {} : list;

const esc = (value: unknown) =>
  String(value).replace(
    /[&<>"']/g,
    (s) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[s]!,
  );

const icon = (name: string) => `<i aria-hidden="true" class="ph-fill ph-${name}"></i>`;
const NO_CLOTHES_OFF: Record<ClothesKey, boolean> = { head: false, body: false, bottom: false };
/** Lua saves outfits from what the ped wears: not while a clothes toggle has pieces off */
const clothesOff = () => clothes.head || clothes.body || clothes.bottom;

function createUpdates() {
  return new AppearanceUpdates(
    () => {
      if (visible) render();
    },
    (failure) => showError(failure, generation),
  );
}

function commit(key: string, operation: () => Promise<void>) {
  queue.enqueue(key, operation);
}

function showError(failure: unknown, session: number) {
  if (session !== generation || !visible) return;
  if (failure instanceof Error && failure.name === "AbortError") return;
  console.error(failure);
  error = L().editor.updateFailed;
  render();
}

/** Fire-and-forget callback whose failure shows the error line */
function send(operation: Promise<unknown>) {
  const session = generation;
  operation.catch((failure) => showError(failure, session));
}

// ---------------------------------------------------------------------------------------------------------------------
// Menu structure

function allowedTab(id: TabId): boolean {
  if (!config) return false;
  const freemode = isFreemode();
  switch (id) {
    case "ped":
      return config.ped;
    case "headBlend":
      return freemode && config.headBlend;
    case "faceFeatures":
      return freemode && config.faceFeatures;
    case "hair":
      return config.headOverlays;
    case "headOverlays":
      return freemode && config.headOverlays;
    case "components":
      return config.components;
    case "props":
      return config.props;
    case "tattoos":
      return freemode && config.tattoos && Object.keys(tattooZones()).length > 0;
  }
}

function clothingGroups(kind: ClothingPieceKind): ClothingGroupSettings[] {
  if (!enabled("clothingGroups") || !settings?.clothingGroups || !config) return [];
  return settings.clothingGroups.filter((group) => {
    if (kind === "component") {
      const slot = COMPONENTS.find((c) => c.id === group.component_id);
      return !!slot && config!.componentConfig[slot.config] && !(slot.id === TRACKER_COMPONENT && config!.hasTracker);
    }
    const slot = PROPS.find((p) => p.id === group.prop_id);
    return !!slot && config!.propConfig[slot.config];
  });
}

const outfitsActive = () =>
  !!config?.components && (enabled("outfitsInEditor") || (enabled("starterOutfits") && !!config.starterOutfits));

/** Tattoos the current ped can wear, by zone, without the hair fades */
function tattooZones(): TattooList {
  const items = asList(settings?.tattoos.items);
  const zones: TattooList = {};
  for (const [zone, list] of Object.entries(items)) {
    if (zone === FADE_ZONE) continue;
    const wearable = list.filter((t) => (isMale() ? t.hashMale : t.hashFemale) !== "");
    if (wearable.length > 0) zones[zone] = wearable;
  }
  return zones;
}

function rail(id: TabId): Rail {
  const l = L();
  if (!config || !settings) return [];
  switch (id) {
    case "ped":
      return [["models", l.ped.model, "person"]];
    case "headBlend":
      return (["shape", "skin", "race"] as BlendSection[]).map((key) => [key, blendLabels(l, key)[0], BLEND_ICONS[key]]);
    case "faceFeatures":
      return FACE_FEATURES.map(({ group, icon }) => [group, l.faceFeatures[group].title, icon]);
    case "hair":
      return [
        ["hair", l.headOverlays.hair.title, OVERLAY_ICONS.hair],
        ...(isFreemode() ? HAIR_OVERLAYS.map((key): Rail[number] => [key, l.headOverlays[key], OVERLAY_ICONS[key]]) : []),
      ];
    case "headOverlays":
      return FACE_OVERLAYS.map((key) => [key, l.headOverlays[key], OVERLAY_ICONS[key]]);
    case "components": {
      const entries: Rail = [];
      if (outfitsActive()) entries.push(["outfits", l.outfits.title, "users"]);
      if (!isFreemode()) entries.push(["c0", l.components.head, "user"]);
      for (const slot of COMPONENTS) {
        if (!config.componentConfig[slot.config]) continue;
        if (slot.id === TRACKER_COMPONENT && config.hasTracker) continue;
        entries.push([`c${slot.id}`, l.components[slot.label], slot.icon]);
      }
      for (const group of clothingGroups("component")) entries.push([`g${group.id}`, group.label, "dots-nine"]);
      return entries;
    }
    case "props":
      return [
        ...PROPS.filter((slot) => config!.propConfig[slot.config]).map(
          (slot): Rail[number] => [`p${slot.id}`, l.props[slot.label], slot.icon],
        ),
        ...clothingGroups("prop").map((group): Rail[number] => [`g${group.id}`, group.label, "dots-nine"]),
      ];
    case "tattoos":
      return Object.keys(tattooZones()).map((zone) => [zone, l.tattoos.items[zone] ?? zone, "paint-brush"]);
  }
}

/** Camera preset each section opens with */
function cameraFor(id: TabId, key: string): CameraKey {
  switch (id) {
    case "headBlend":
    case "faceFeatures":
      return "head";
    case "hair":
    case "headOverlays":
      return key === "chestHair" || key === "bodyBlemishes" ? "body" : "head";
    case "components": {
      const slot = sectionSlot(key);
      if (!slot) return "default";
      return slot.id === 4 || slot.id === 6 ? "bottom" : slot.id === 1 || slot.id === 0 ? "head" : "body";
    }
    case "props":
      return sectionSlot(key)?.id === 6 || sectionSlot(key)?.id === 7 ? "body" : "head";
    case "tattoos":
      return key === "ZONE_HEAD" ? "head" : key.endsWith("_LEG") ? "bottom" : "body";
    default:
      return "default";
  }
}

// Always posted, also for the current preset: Lua queues a request that arrives during a transition
function setCamera(key: CameraKey) {
  camera = key;
  rotation = undefined;
  send(post("appearance_set_camera", key));
}

function resetSection() {
  query = "";
  selectedOnly = false;
  limit = BATCH;
  resetScroll = true;
  notice = "";
  tattoo = undefined;
}

function navigate(id: TabId) {
  if (!allowedTab(id)) return;
  tab = id;
  resetSection();
  section = rail(id)[0]?.[0] ?? "";
  setCamera(cameraFor(tab, section));
  render();
}

function chooseSection(key: string) {
  section = key;
  resetSection();
  setCamera(cameraFor(tab, section));
  render();
}

function cycle(direction: number) {
  const index = TABS.indexOf(tab);
  for (let step = 1; step <= TABS.length; step++) {
    const next = TABS[(index + direction * step + TABS.length * step) % TABS.length];
    if (allowedTab(next)) return navigate(next);
  }
}

/** Keeps the current tab and section when they still exist (model change, outfit), else the first allowed tab */
function revalidate() {
  if (!allowedTab(tab)) {
    const first = TABS.find(allowedTab);
    if (first) navigate(first);
    return;
  }
  if (!rail(tab).some(([key]) => key === section)) section = rail(tab)[0]?.[0] ?? "";
}

// ---------------------------------------------------------------------------------------------------------------------
// Clothing slots, clothing items, thumbnails

function sectionSlot(key = section): Slot | undefined {
  if (!appearance || !settings) return;
  const l = L();
  let kind: ClothingPieceKind, id: number, group: ClothingGroupSettings | undefined;

  if (key.startsWith("g")) {
    group = settings.clothingGroups?.find((g) => `g${g.id}` === key);
    if (!group) return;
    kind = group.component_id !== undefined ? "component" : "prop";
    id = (group.component_id ?? group.prop_id)!;
  } else if (/^[cp]\d+$/.test(key)) {
    kind = key[0] === "c" ? "component" : "prop";
    id = Number(key.slice(1));
  } else return;

  const component = kind === "component";
  const value = component
    ? appearance.components.find((c) => c.component_id === id)
    : appearance.props.find((p) => p.prop_id === id);
  const limits = component
    ? settings.components.find((c) => c.component_id === id)
    : settings.props.find((p) => p.prop_id === id);
  if (!value || !limits) return;

  const meta = component ? COMPONENTS.find((c) => c.id === id) : PROPS.find((p) => p.id === id);
  const label = group?.label ?? (meta ? (component ? l.components[meta.label as keyof Locales["components"]] : l.props[meta.label as keyof Locales["props"]]) : l.components.head);
  return { kind, id, value, limits, label, icon: meta?.icon ?? "user", group };
}

const clothingItems = (): ClothingItemsSettings | undefined =>
  enabled("clothingItems") ? settings?.clothingItems : undefined;

/** The slot's piece when the visit started (same model): it is worn, so neither charged nor hidden by "owned only" */
function initialPiece(slot: Slot): { drawable: number; texture: number } | undefined {
  if (!initial || initial.model !== appearance?.model) return;
  return slot.kind === "component"
    ? initial.components.find((c) => c.component_id === slot.id)
    : initial.props.find((p) => p.prop_id === slot.id);
}

/** "Owned only" applies to slots with a choice: not without clothing items, in free mode or for free-for-all slots */
function ownedFilterApplies(items: ClothingItemsSettings | undefined, slot: Slot): items is ClothingItemsSettings {
  return !!items && items.mode !== "free" && !clothingSlotRule(items, slot.kind, slot.id)?.all;
}

function statusBadge(status: ClothingPieceStatus, price: number): Pick<Card, "badge" | "badgeClass"> {
  const l = L().clothingItems;
  switch (status) {
    case "worn":
      return { badge: l.worn, badgeClass: "worn" };
    case "owned":
      return { badge: l.owned, badgeClass: "owned" };
    case "buy":
      return { badge: format(l.buy, price), badgeClass: "buy" };
    case "missing":
      return { badge: l.missing, badgeClass: "missing" };
    default:
      return {};
  }
}

/** Ownership of a drawable card: free, worn or owned in any texture, else what a new piece needs */
function drawableBadge(slot: Slot, drawable: number): Pick<Card, "badge" | "badgeClass"> {
  const items = clothingItems();
  if (!items || items.mode === "free") return {};
  const piece = { kind: slot.kind, id: slot.id, drawable, texture: 0 };
  if (isFreeClothingPiece(items, piece)) return {};
  const owned = items.owned.filter((o) => o.kind === slot.kind && o.id === slot.id && o.drawable === drawable);
  const status: ClothingPieceStatus = owned.some((o) => o.worn) || initialPiece(slot)?.drawable === drawable
    ? "worn"
    : owned.some((o) => o.count > 0)
      ? "owned"
      : clothingPieceStatus(items, piece);
  return statusBadge(status, clothingSlotPrice(items, slot.kind, slot.id));
}

function textureBadge(slot: Slot, texture: number): Pick<Card, "badge" | "badgeClass"> {
  const items = clothingItems();
  if (!items || items.mode === "free") return {};
  const piece = { kind: slot.kind, id: slot.id, drawable: slot.value.drawable, texture };
  const start = initialPiece(slot);
  const unchanged = !!start && start.drawable === piece.drawable && (piece.drawable < 0 || start.texture === texture);
  const status = unchanged && !isFreeClothingPiece(items, piece) ? "worn" : clothingPieceStatus(items, piece);
  return statusBadge(status, clothingSlotPrice(items, slot.kind, slot.id));
}

function thumbnail(slot: Slot, drawable: number, texture = 0): string | undefined {
  const templates = enabled("thumbnails") ? settings?.thumbnails : undefined;
  return templates && thumbnailUrl(templates, slot.kind, slot.id, drawable, texture);
}

// ---------------------------------------------------------------------------------------------------------------------
// Rendering helpers

function heading(label: string, extra = "") {
  return `<h3>${esc(label)}${extra}</h3>`;
}

function railHtml(entries: Rail) {
  return `<nav class="rail" aria-label="${esc(L().editor.categories)}">${entries
    .map(
      ([key, label, image]) =>
        `<button data-section="${esc(key)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${section === key}" class="${section === key ? "active" : ""}">${icon(image)}</button>`,
    )
    .join("")}</nav>`;
}

function cardHtml({ key, label, selected = false, current = false, icon: image, image: src, badge, badgeClass }: Card) {
  const visual = image || src;
  const classes = ["tile", visual ? "captioned catalog-card" : "", selected ? "selected" : "", current ? "current" : ""];
  return `<button class="${classes.join(" ")}" data-choice="${esc(key)}" aria-label="${esc(label)}" aria-pressed="${selected}" title="${esc(label)}">${
    visual ? `<div class="catalog-fallback">${image ? icon(image) : ""}</div>` : ""
  }${src && !failedImages.has(src) ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">` : ""}${
    badge ? `<em class="badge ${badgeClass ?? ""}">${esc(badge)}</em>` : ""
  }<span>${esc(label)}</span>${selected ? icon("check") : ""}</button>`;
}

/** Search-filtered gallery rendered in batches */
function gallery(cards: Card[], classes = "", search = true) {
  const filtered = cards.filter(
    (card) =>
      (!selectedOnly || card.selected) &&
      (!search || !query || card.label.toLowerCase().includes(query.toLowerCase())),
  );
  const shown = filtered.slice(0, limit);
  return `<div class="grid ${classes}">${
    shown.map(cardHtml).join("") || `<p class="empty">${esc(L().editor.noResults)}</p>`
  }${filtered.length > shown.length ? '<div class="more" aria-hidden="true"></div>' : ""}</div>`;
}

function strip(cards: Card[]) {
  return `<div class="grid strip">${cards.map(cardHtml).join("") || `<p class="empty">${esc(L().editor.noResults)}</p>`}</div>`;
}

const decimals = (step: number) => (String(step).split(".")[1] ?? "").length;

function rangeText(value: number, min: number, max: number, step: number) {
  return min >= 0 && max <= 1 ? `${Math.round(((value - min) / (max - min || 1)) * 100)}%` : value.toFixed(decimals(step));
}

function range(key: string, label: string, value: number, min: number, max: number, step: number) {
  const fill = ((value - min) / (max - min || 1)) * 100;
  return `<section class="adjustment">${heading(label)}<div class="slider"><input type="range" data-range="${esc(key)}" aria-label="${esc(label)}" min="${min}" max="${max}" step="${step}" value="${value}" style="--fill:${fill}%"><output>${rangeText(value, min, max, step)}</output></div></section>`;
}

function searchBar() {
  const l = L();
  const slot = sectionSlot();
  const owned = !!slot && ownedFilterApplies(clothingItems(), slot);
  return `<div class="search">${icon("magnifying-glass")}<input type="search" data-search aria-label="${esc(l.editor.search)}" placeholder="${esc(l.editor.search)}" value="${esc(query)}">${
    owned
      ? `<button data-action="owned-only" title="${esc(l.clothingItems.ownedOnly)}" aria-label="${esc(l.clothingItems.ownedOnly)}" aria-pressed="${ownedOnly}" class="${ownedOnly ? "active" : ""}">${icon("backpack")}</button>`
      : ""
  }<button data-action="filter" title="${esc(l.editor.selectedOnly)}" aria-label="${esc(l.editor.selectedOnly)}" aria-pressed="${selectedOnly}" class="${selectedOnly ? "active" : ""}">${icon("funnel")}</button></div>`;
}

function palette(key: string, items: number[][] | undefined, selected: number | undefined, label: string) {
  if (!items || items.length === 0) return "";
  return `${heading(label)}<div class="palette">${items
    .map(
      (rgb, i) =>
        `<button aria-label="${esc(label)} ${i}" title="${i}" data-choice="${key}:${i}" aria-pressed="${selected === i}" class="${selected === i ? "selected" : ""}" style="background:rgb(${rgb.join(",")})">${selected === i ? icon("check") : ""}</button>`,
    )
    .join("")}</div>`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Panels: each returns [content, aside]

type Panel = [string, string?];

function pedPanel(): Panel {
  return [
    searchBar() +
      gallery(
        settings!.ped.model.items.map((model) => ({
          key: `model:${model}`,
          label: model,
          selected: appearance!.model === model,
        })),
        "two",
      ),
  ];
}

function blendPanel(): Panel {
  const key = section as BlendSection;
  if (!BLEND_KEYS[key]) return [""];
  const [first, second, mix] = BLEND_KEYS[key];
  const [, firstLabel, secondLabel, mixLabel] = blendLabels(L(), key);
  if (parent !== first && parent !== second) parent = first;
  const editing = parent as typeof first;
  const blend = appearance!.headBlend;
  const limits = settings!.headBlend;
  const parentLabel = editing === first ? firstLabel : secondLabel;

  const content =
    `<div class="parents">${cardHtml({ key: `parent:${first}`, label: `${firstLabel} #${blend[first]}`, selected: editing === first, icon: "user" })}${cardHtml({ key: `parent:${second}`, label: `${secondLabel} #${blend[second]}`, selected: editing === second, icon: "user" })}</div>` +
    range(`blend:${mix}`, mixLabel, blend[mix], limits[mix].min, limits[mix].max, (limits[mix] as { factor: number }).factor) +
    heading(parentLabel) +
    gallery(
      values(limits[editing]).map((i) => ({ key: `blend:${i}`, label: `${parentLabel} #${i}`, selected: blend[editing] === i, icon: "user" })),
      "",
      false,
    );
  return [content];
}

function featurePanel(): Panel {
  const group = FACE_FEATURES.find((g) => g.group === section);
  if (!group) return [""];
  const l = L();
  return [
    `<div class="adjustments">${group.items
      .map(([key, label]) => {
        const limits = settings!.faceFeatures[key];
        return range(`feature:${key}`, featureLabel(l, group.group, label), appearance!.faceFeatures[key], limits.min, limits.max, limits.factor);
      })
      .join("")}</div>`,
  ];
}

function hairPanel(): Panel {
  const l = L();
  const hair = appearance!.hair;
  const limits = settings!.hair;
  const cards = values(limits.style, limits.blacklist.drawables).map((i) => ({
    key: `hair:${i}`,
    label: `${l.headOverlays.hair.style} #${i}`,
    selected: hair.style === i,
    icon: "hair-dryer",
  }));
  const textures = values(limits.texture, limits.blacklist.textures);
  let aside =
    textures.length > 1
      ? heading(l.headOverlays.hair.texture) +
        strip(textures.map((i) => ({ key: `hairtexture:${i}`, label: `#${i}`, selected: hair.texture === i })))
      : "";

  if (isFreemode()) {
    aside += palette("haircolor", limits.color.items, hair.color, l.headOverlays.hair.color);
    aside += palette("highlight", limits.highlight.items, hair.highlight, l.headOverlays.hair.highlight);
    const fades = asList(settings!.tattoos.items)[FADE_ZONE] ?? [];
    if (!config!.automaticFade && fades.length > 0) {
      const current = asList(appearance!.tattoos)[FADE_ZONE]?.[0]?.name;
      aside +=
        heading(l.headOverlays.hair.fade) +
        strip(fades.map((fade, i) => ({ key: `fade:${i}`, label: `#${i}`, selected: fade.name === current })));
    }
  }
  return [searchBar() + gallery(cards), aside];
}

function overlayPanel(): Panel {
  const l = L();
  if (section === "eyeColor") {
    return [
      gallery(
        values(settings!.eyeColor).map((i) => ({ key: `eye:${i}`, label: `${l.headOverlays.eyeColor} #${i}`, selected: appearance!.eyeColor === i, icon: "eye" })),
        "",
        false,
      ),
    ];
  }

  const key = section as keyof PedHeadOverlays;
  const limits = settings!.headOverlays[key];
  const value = appearance!.headOverlays[key];
  if (!limits || !value) return [`<p class="empty">${esc(l.editor.noResults)}</p>`];
  const label = l.headOverlays[key];
  const cards: Card[] = [
    { key: "style:-1", label: l.editor.none, selected: value.opacity === 0, icon: "circle" },
    ...values(limits.style).map((i) => ({
      key: `style:${i}`,
      label: `${label} #${i}`,
      selected: value.style === i && value.opacity > 0,
      icon: OVERLAY_ICONS[key],
    })),
  ];
  let aside = range("overlay:opacity", l.headOverlays.opacity, value.opacity, limits.opacity.min, limits.opacity.max, limits.opacity.factor);
  aside += palette("overlaycolor", limits.color?.items, value.color, l.headOverlays.color);
  if (SECOND_COLOR_OVERLAYS.includes(key))
    aside += palette("overlaysecond", limits.color?.items, value.secondColor, l.headOverlays.secondColor);
  return [searchBar() + gallery(cards), aside];
}

function slotPanel(): Panel {
  if (section === "outfits") return outfitPanel();
  const l = L();
  const slot = sectionSlot();
  if (!slot) return [`<p class="empty">${esc(l.editor.noResults)}</p>`];

  const items = clothingItems();
  const filterOwned = ownedOnly && ownedFilterApplies(items, slot);
  const start = initialPiece(slot);
  let drawables = slot.group
    ? slot.group.drawables.filter((d) => !slot.limits.blacklist.drawables.includes(d))
    : values(slot.limits.drawable, slot.limits.blacklist.drawables);
  if (filterOwned) {
    const owned = new Set(ownedClothingDrawables(items, slot.kind, slot.id));
    if (start) owned.add(start.drawable);
    drawables = drawables.filter((d) => owned.has(d));
  }

  const cards = drawables.map((drawable, index): Card =>
    drawable < 0
      ? { key: "drawable:-1", label: l.editor.none, selected: slot.value.drawable === -1, icon: "circle" }
      : {
          key: `drawable:${drawable}`,
          label: `${slot.label} #${slot.group ? index + 1 : drawable}`,
          selected: slot.value.drawable === drawable,
          icon: slot.icon,
          image: thumbnail(slot, drawable, drawable === slot.value.drawable ? slot.value.texture : 0),
          ...drawableBadge(slot, drawable),
        },
  );

  let textures = slot.value.drawable < 0 ? [] : values({ min: Math.max(slot.limits.texture.min, 0), max: slot.limits.texture.max }, slot.limits.blacklist.textures);
  if (filterOwned) {
    const owned = ownedClothingTextures(items, slot.kind, slot.id, slot.value.drawable);
    if (start && start.drawable === slot.value.drawable) owned.push(start.texture);
    if (owned.length > 0) textures = textures.filter((t) => owned.includes(t));
  }
  let aside = textures.length
    ? heading(l.editor.textures) +
      strip(
        textures.map((texture) => ({
          key: `texture:${texture}`,
          label: `${l.components.texture} #${texture}`,
          selected: slot.value.texture === texture,
          icon: slot.icon,
          image: settings?.thumbnails?.perTexture ? thumbnail(slot, slot.value.drawable, texture) : undefined,
          ...textureBadge(slot, texture),
        })),
      )
    : "";

  const takeOff = items && slot.kind === "component" ? clothingSlotRule(items, slot.kind, slot.id)?.takeOff : undefined;
  if (takeOff !== undefined && takeOff !== slot.value.drawable)
    aside += `<div class="actions"><button data-choice="drawable:${takeOff}">${esc(l.clothingItems.takeOff)}</button></div>`;

  return [searchBar() + gallery(cards), aside];
}

function outfitCard(outfit: EditorOutfit): Card {
  const l = L();
  return {
    key: `outfit:${outfit.id}`,
    label: outfit.name,
    selected: wornOutfit === outfit.id,
    icon: outfit.source === "player" ? "t-shirt" : outfit.source === "starter" ? "users" : "shield",
    badge: l.outfits.sources[outfit.source],
  };
}

function outfitPanel(): Panel {
  const l = L();
  let content = "";
  if (enabled("starterOutfits") && config!.starterOutfits) {
    content +=
      heading(l.starterOutfits.title) +
      `<p class="hint">${esc(l.starterOutfits.description)}</p>` +
      gallery(starterOutfits.map(outfitCard), "", false);
  }
  let aside = "";
  if (enabled("outfitsInEditor")) {
    const list = outfits?.outfits ?? [];
    content +=
      heading(l.outfits.title, outfits ? ` <small>${esc(format(l.outfits.count, outfits.saved, outfits.max))}</small>` : "") +
      (list.length ? gallery(list.map(outfitCard), "", false) : `<p class="empty">${esc(l.outfits.empty)}</p>`);
    const target = list.find((o) => o.id === updateTarget && o.source === "player");
    // Saving while a clothes toggle is off would store the stripped look
    const off = clothesOff() ? "disabled" : "";
    aside =
      `<form class="outfit-form" data-form="save-outfit"><input data-outfit-name maxlength="50" aria-label="${esc(l.outfits.namePlaceholder)}" placeholder="${esc(l.outfits.namePlaceholder)}" value="${esc(outfitName)}"><button type="submit" ${off}>${esc(l.outfits.save)}</button></form>` +
      (target
        ? `<div class="actions"><button data-action="update-outfit" title="${esc(target.name)}" ${off}>${esc(l.outfits.update)}</button></div>`
        : "");
  }
  return [content, aside];
}

function tattooPanel(): Panel {
  const l = L();
  const zone = tattooZones()[section] ?? [];
  const applied = asList(appearance!.tattoos)[section] ?? [];
  const cards = zone.map((t) => ({
    key: `tattoo:${t.name}`,
    label: t.label,
    selected: applied.some((a) => a.name === t.name),
    current: tattoo?.name === t.name,
    icon: "paint-brush",
  }));

  let aside = "";
  const current = tattoo && zone.find((t) => t.name === tattoo!.name);
  if (current && tattoo) {
    const limits = settings!.tattoos.opacity;
    const isApplied = applied.some((a) => a.name === current.name);
    aside +=
      range("tattoo:opacity", `${current.label} · ${l.tattoos.opacity}`, tattoo.opacity, limits.min, limits.max, limits.factor) +
      `<div class="actions"><button data-action="${isApplied ? "tattoo-delete" : "tattoo-apply"}">${esc(isApplied ? l.tattoos.delete : l.tattoos.apply)}</button></div>`;
  }
  const any = Object.entries(asList(appearance!.tattoos)).some(([key, list]) => key !== FADE_ZONE && list.length > 0);
  if (any) aside += `<div class="actions"><button data-action="tattoo-clear">${esc(l.tattoos.deleteAll)}</button></div>`;
  return [searchBar() + gallery(cards), aside];
}

function panel(): Panel {
  switch (tab) {
    case "ped":
      return pedPanel();
    case "headBlend":
      return blendPanel();
    case "faceFeatures":
      return featurePanel();
    case "hair":
      return section === "hair" ? hairPanel() : overlayPanel();
    case "headOverlays":
      return overlayPanel();
    case "components":
    case "props":
      return slotPanel();
    case "tattoos":
      return tattooPanel();
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Render

function cameraBar() {
  const l = L();
  const button = (action: string, label: string, image: string, pressed: boolean) =>
    `<button data-action="${action}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${pressed}">${image}</button>`;
  let html = `<nav class="appearance-camera" aria-label="${esc(l.editor.camera)}"><span>${esc(l.editor.camera)}</span>`;
  html += button("camera:head", l.editor.cameraHead, icon("user"), camera === "head");
  html += button("camera:body", l.editor.cameraBody, icon("person"), camera === "body");
  html += button("camera:bottom", l.editor.cameraBottom, icon("sneaker"), camera === "bottom");
  html += button("rotate:left", l.editor.rotateLeft, "↶", rotation === "left");
  html += button("rotate:right", l.editor.rotateRight, "↷", rotation === "right");
  html += button("turn-around", l.editor.turnAround, icon("arrows-horizontal"), false);
  html += button("camera:default", l.camera.resetView, icon("scan"), false);
  if (enabled("cameraLight")) html += button("light", l.camera.light, icon("sun"), light);
  if (enabled("cameraPoses"))
    html += `<button data-action="pose" class="pose" title="${esc(l.camera.pose)}" aria-label="${esc(`${l.camera.pose}: ${l.camera.poses[pose]}`)}">${icon("hand")}<small>${esc(l.camera.poses[pose])}</small></button>`;
  html += `<span class="separator">${esc(l.editor.clothes)}</span>`;
  html += button("clothes:head", l.editor.clothesHead, icon("baseball-cap"), clothes.head);
  html += button("clothes:body", l.editor.clothesBody, icon("t-shirt"), clothes.body);
  html += button("clothes:bottom", l.editor.clothesBottom, icon("pants"), clothes.bottom);
  return html + "</nav>";
}

function costBox() {
  const items = clothingItems();
  if (!items || items.mode === "free" || !appearance) return "";
  const l = L().clothingItems;
  const cart = clothingCart(items, initial, appearance);
  const lines = cart.lines.length
    ? cart.lines.map((line) => `${line.status === "buy" ? `$${line.price.toLocaleString()}` : line.status === "owned" ? l.fromInventory : l.missing}`).join(" · ")
    : l.cartEmpty;
  const fee = items.mode === "shop" && items.basePrice > 0 ? `${l.storeFee} $${items.basePrice.toLocaleString()} · ` : "";
  return `<div class="cost" title="${esc(fee + lines)}"><span>${esc(items.mode === "shop" ? l.total : l.cart)}</span><strong>${
    items.mode === "shop" ? `$${cart.total.toLocaleString()}` : esc(cart.lines.length ? String(cart.lines.length) : l.cartEmpty)
  }</strong>${cart.missing ? `<small class="warning">${esc(format(l.missingWarning, cart.missing))}</small>` : ""}</div>`;
}

function modalHtml() {
  const l = L();
  if (modal === "save" || modal === "exit") {
    const text = l.modal[modal];
    return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><section><h2 id="dialog-title">${esc(text.title)}</h2><p>${esc(text.description)}</p><button data-action="accept-${modal}">${esc(l.modal.accept)}</button><button data-action="close-modal">${esc(l.modal.decline)}</button></section></div>`;
  }
  if (modal === "face") {
    const exporting = faceCode.mode === "export";
    return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><section><h2 id="dialog-title">${esc(l.faceCode.title)}</h2><nav class="modal-tabs"><button data-action="face:export" class="${exporting ? "active" : ""}">${esc(l.faceCode.export)}</button><button data-action="face:import" class="${exporting ? "" : "active"}">${esc(l.faceCode.import)}</button></nav><textarea data-face-code ${exporting ? "readonly" : ""} placeholder="${esc(l.faceCode.placeholder)}" spellcheck="false">${esc(faceCode.text)}</textarea>${
      notice ? `<p class="notice">${esc(notice)}</p>` : ""
    }<button data-action="${exporting ? "face-copy" : "face-apply"}">${esc(exporting ? l.faceCode.copy : l.faceCode.apply)}</button><button data-action="close-modal">${esc(l.thumbnails.close)}</button></section></div>`;
  }
  return "";
}

const canRandomize = () =>
  enabled("randomize") && isFreemode() && !!config?.headBlend && config.faceFeatures && config.headOverlays;
const canRandomOutfit = () => enabled("randomOutfit") && !!(config?.components || config?.props);
const canFaceCode = () => enabled("faceImportExport") && isFreemode() && !!config?.headBlend && config.faceFeatures;

function render() {
  if (!visible) {
    root.innerHTML = "";
    return;
  }
  const l = L();

  if (!config || !settings || !appearance) {
    root.innerHTML = error
      ? `<main class="appearance loading"><div class="error" role="alert"><p>${esc(error)}</p><button data-action="retry">${esc(l.editor.dismiss)}</button><button data-action="exit">${esc(l.modal.exit.title)}</button></div></main>`
      : "";
    bind();
    return;
  }

  const focus = document.activeElement as HTMLElement | null;
  const focusKey = focus?.matches("[data-search],[data-outfit-name]") ? (focus.hasAttribute("data-search") ? "[data-search]" : "[data-outfit-name]") : "";
  const caret = focus instanceof HTMLInputElement ? focus.selectionStart : null;
  const scroll = resetScroll ? 0 : (root.querySelector(".content")?.scrollTop ?? 0);
  const asideScroll = resetScroll ? 0 : (root.querySelector(".variants")?.scrollTop ?? 0);
  resetScroll = false;

  const [content, aside] = panel();
  const sectionLabel = rail(tab).find(([key]) => key === section)?.[1] ?? "";
  const disabled = busy ? "disabled" : "";
  const orbit = enabled("orbitCamera");
  const hint = orbit ? l.camera.hint + (enabled("cameraTurnPed") ? ` · ${l.camera.hintTurnPed}` : "") : "";
  const tools = [
    tab === "headBlend" && canFaceCode() ? `<button data-action="face-open" title="${esc(l.faceCode.title)}">${icon("dna")}<span>${esc(l.faceCode.title)}</span></button>` : "",
  ].join("");

  root.innerHTML = `
    ${orbit ? `<div class="camera-space" aria-hidden="true"></div>` : ""}
    <main class="appearance" aria-label="${esc(l.editor.title)}" aria-busy="${busy}" ${modal ? "inert" : ""}>
      <header class="appearance-heading"><p>${esc(l.editor.subtitle)}</p><h1>${esc(l.editor.title)}</h1></header>
      <nav class="tabs">
        ${TABS.filter(allowedTab)
          .map((id) => `<button data-tab="${id}" class="${id === tab ? "active" : ""}" aria-pressed="${id === tab}" ${disabled}>${esc(tabLabel(l, id))}</button>`)
          .join("")}
      </nav>
      <div class="section-heading">
        ${config.enableExit ? `<button data-action="back" aria-label="${esc(l.editor.back)}" title="${esc(l.editor.back)}" ${disabled}>${icon("caret-left")}</button>` : ""}
        <h2>${esc(tabLabel(l, tab))}</h2>${sectionLabel ? `<span class="slash">/</span><span class="label">${esc(sectionLabel)}</span>` : ""}
        ${tools ? `<div class="tools">${tools}</div>` : ""}
      </div>
      <div class="panel">${railHtml(rail(tab))}<div class="content">${content}</div></div>
      ${aside ? `<aside class="variants">${aside}</aside>` : ""}
      ${cameraBar()}
      ${error ? `<div class="error" role="alert"><p>${esc(error)}</p><button data-action="dismiss">${esc(l.editor.dismiss)}</button></div>` : ""}
      ${notice && !modal ? `<div class="notice" role="status"><p>${esc(notice)}</p></div>` : ""}
      <div class="confirmation">
        ${costBox()}
        <button data-action="save" ${disabled}><span>${esc(busy ? l.editor.saving : l.editor.confirm)}</span><kbd>ENTER</kbd></button>
      </div>
      <footer class="keyboard-hints">
        <span><kbd>Q</kbd> <kbd>E</kbd> ${esc(l.editor.categories)}</span>
        ${canRandomize() ? `<button data-action="randomize" ${disabled}><kbd>R</kbd> ${esc(l.randomize)}</button>` : ""}
        ${canRandomOutfit() ? `<button data-action="random-outfit" ${disabled}><kbd>T</kbd> ${esc(l.randomOutfit)}</button>` : ""}
        ${config.enableExit ? `<button data-action="back" ${disabled}><kbd>ESC</kbd> ${esc(l.editor.back)}</button>` : ""}
      </footer>
    </main>
    ${hint ? `<div class="camera-hint">${esc(hint)}</div>` : ""}
    ${modalHtml()}
  `;

  if (busy) root.querySelectorAll<HTMLButtonElement | HTMLInputElement>(".panel button, .panel input, .variants button, .variants input").forEach((control) => (control.disabled = true));
  root.querySelector(".content")?.scrollTo(0, scroll);
  root.querySelector(".variants")?.scrollTo(0, asideScroll);

  if (modal) root.querySelector<HTMLElement>(".modal textarea:not([readonly]), .modal button")?.focus();
  else if (focusKey) {
    const input = root.querySelector<HTMLInputElement>(focusKey);
    input?.focus();
    if (input && caret !== null) input.setSelectionRange(caret, caret);
  }

  bind();
}

// ---------------------------------------------------------------------------------------------------------------------
// Changes (queued: one NUI change at a time, superseded ones dropped)

function replaceComponentSettings(next: ComponentSettings) {
  const list = settings!.components;
  const index = list.findIndex((c) => c.component_id === next.component_id);
  if (index === -1) list.push(next);
  else list[index] = next;
}

function replacePropSettings(next: PropSettings) {
  const list = settings!.props;
  const index = list.findIndex((p) => p.prop_id === next.prop_id);
  if (index === -1) list.push(next);
  else list[index] = next;
}

function splitLinked({ linkedComponents, ...own }: ChangeComponentResult) {
  return { own: own as ComponentSettings, linked: linkedComponents ?? [] };
}

async function changeComponent(id: number, drawable: number, texture: number) {
  const current = appearance!.components.find((c) => c.component_id === id);
  if (!current) return;
  Object.assign(current, { drawable, texture });

  let { own, linked } = splitLinked(await post("appearance_change_component", { ...current }));
  const allowed = allowedTexture(current.texture, own);
  if (allowed !== current.texture) {
    current.texture = allowed;
    own = splitLinked(await post("appearance_change_component", { ...current })).own;
  }
  replaceComponentSettings(own);
  for (const { component, settings: linkedSettings } of linked) {
    const target = appearance!.components.find((c) => c.component_id === component.component_id);
    if (target) Object.assign(target, component);
    else appearance!.components.push(component);
    replaceComponentSettings(linkedSettings);
  }
}

async function changeProp(id: number, drawable: number, texture: number) {
  const current = appearance!.props.find((p) => p.prop_id === id);
  if (!current) return;
  Object.assign(current, { drawable, texture });

  let result = await post("appearance_change_prop", { ...current });
  const allowed = allowedTexture(current.texture, result);
  if (allowed !== current.texture) {
    current.texture = allowed;
    result = await post("appearance_change_prop", { ...current });
  }
  replacePropSettings(result);
}

async function changeHair(next: Partial<PedHair>) {
  Object.assign(appearance!.hair, next);
  let result = await post("appearance_change_hair", { ...appearance!.hair });
  // The texture range belongs to the style (a face code from another server may name a texture this style lacks)
  const texture = appearance!.hair.texture > result.texture.max ? 0 : appearance!.hair.texture;
  const allowed = allowedTexture(texture, result);
  if (allowed !== appearance!.hair.texture) {
    appearance!.hair.texture = allowed;
    result = await post("appearance_change_hair", { ...appearance!.hair });
  }
  settings!.hair = result;
}

async function changeOverlay(key: keyof PedHeadOverlays, next: Partial<PedHeadOverlayValue>) {
  appearance!.headOverlays[key] = { ...appearance!.headOverlays[key], ...next };
  await post("appearance_change_head_overlay", appearance!.headOverlays);
}

/** Model, outfit and random clothes answers replace both the settings and the appearance */
async function replaceAll(update: AppearanceUpdate, modelChanged: boolean) {
  settings = update.appearanceSettings;
  appearance = update.appearanceData;
  tattoo = undefined;
  // Lua applied the pieces with every clothes toggle on again
  clothes = { ...NO_CLOTHES_OFF };
  if (modelChanged) {
    wornOutfit = updateTarget = "";
    await loadOutfits();
  }
  revalidate();
}

function choose(key: string) {
  const separator = key.indexOf(":");
  const kind = key.slice(0, separator),
    raw = key.slice(separator + 1),
    id = Number(raw),
    target = section;
  const l = L();

  if (kind === "parent") {
    parent = raw;
    render();
    return;
  }

  if (kind === "tattoo") {
    const chosen = tattooZones()[target]?.find((t) => t.name === raw);
    if (!chosen) return;
    const applied = asList(appearance!.tattoos)[target]?.find((t) => t.name === raw);
    tattoo = { name: raw, opacity: applied?.opacity ?? 0.1 };
    previewTattoo(chosen);
    render();
    return;
  }

  // The parent being edited when the card was chosen, not when the queued change runs
  const blendParent = parent as keyof PedAppearance["headBlend"];
  const queueKey = `${tab}:${target}:${kind}${kind === "blend" ? `:${blendParent}` : ""}`;
  commit(queueKey, async () => {
    switch (kind) {
      case "model":
        if (config!.ped) await replaceAll(await post("appearance_change_model", raw), true);
        break;
      case "blend":
        appearance!.headBlend[blendParent] = id;
        await post("appearance_change_head_blend", appearance!.headBlend);
        break;
      case "eye":
        appearance!.eyeColor = id;
        await post("appearance_change_eye_color", id);
        break;
      case "hair":
        await changeHair({ style: id, texture: appearance!.hair.style === id ? appearance!.hair.texture : 0 });
        break;
      case "hairtexture":
        await changeHair({ texture: id });
        break;
      case "haircolor":
        await changeHair({ color: id });
        break;
      case "highlight":
        await changeHair({ highlight: id });
        break;
      case "fade": {
        const fade = asList(settings!.tattoos.items)[FADE_ZONE]?.[id];
        if (!fade) break;
        const updated = withFade(asList(appearance!.tattoos), { ...fade });
        await post("appearance_apply_tattoo", updated);
        appearance!.tattoos = updated;
        break;
      }
      case "style": {
        const overlay = target as keyof PedHeadOverlays;
        const current = appearance!.headOverlays[overlay];
        await changeOverlay(
          overlay,
          id < 0
            ? { opacity: 0 }
            : { style: id, opacity: current.opacity > 0 ? current.opacity : settings!.headOverlays[overlay].opacity.max },
        );
        break;
      }
      case "overlaycolor":
        await changeOverlay(target as keyof PedHeadOverlays, { color: id });
        break;
      case "overlaysecond":
        await changeOverlay(target as keyof PedHeadOverlays, { secondColor: id });
        break;
      case "drawable":
      case "texture": {
        const slot = sectionSlot(target);
        if (!slot) break;
        const drawable = kind === "drawable" ? id : slot.value.drawable;
        const texture = kind === "texture" ? id : drawable === slot.value.drawable ? slot.value.texture : 0;
        wornOutfit = "";
        if (slot.kind === "component") await changeComponent(slot.id, drawable, texture);
        else await changeProp(slot.id, drawable, texture);
        break;
      }
      case "outfit": {
        const result = await post("appearance_apply_outfit", { id: raw });
        if (!result) {
          error = l.outfits.errors.apply;
          break;
        }
        await replaceAll(result, false);
        wornOutfit = raw;
        if (raw.startsWith("player:")) updateTarget = raw;
        break;
      }
    }
  });
}

function previewTattoo(chosen: Tattoo) {
  if (!tattoo) return;
  send(post("appearance_preview_tattoo", { data: asList(appearance!.tattoos), tattoo: previewOf(chosen, tattoo.opacity) }));
}

function currentTattoo(): Tattoo | undefined {
  return tattoo && tattooZones()[section]?.find((t) => t.name === tattoo!.name);
}

function setRange(key: string, value: number) {
  const [kind, name] = key.split(":");
  const target = section;

  if (kind === "tattoo") {
    const chosen = currentTattoo();
    if (!chosen || !tattoo) return;
    tattoo.opacity = value;
    previewTattoo(chosen);
    return;
  }

  commit(`${target}:${key}`, async () => {
    if (kind === "feature") {
      appearance!.faceFeatures[name as keyof PedAppearance["faceFeatures"]] = value;
      await post("appearance_change_face_feature", appearance!.faceFeatures);
    } else if (kind === "blend") {
      appearance!.headBlend[name as keyof PedAppearance["headBlend"]] = value;
      await post("appearance_change_head_blend", appearance!.headBlend);
    } else if (kind === "overlay") {
      await changeOverlay(target as keyof PedHeadOverlays, { opacity: value });
    }
  });
}

function randomize() {
  if (!canRandomize()) return;
  commit("randomize", async () => {
    const randomized = randomizeAppearance(appearance!, settings!, isMale());
    Object.assign(appearance!, { ...randomized, hair: appearance!.hair });
    await Promise.all([
      post("appearance_change_head_blend", randomized.headBlend),
      post("appearance_change_face_feature", randomized.faceFeatures),
      post("appearance_change_head_overlay", randomized.headOverlays),
      post("appearance_change_eye_color", randomized.eyeColor),
    ]);
    await changeHair(randomized.hair);
  });
}

function randomOutfit() {
  if (!canRandomOutfit()) return;
  commit("random-outfit", async () => {
    await replaceAll(await post("appearance_random_outfit"), false);
    wornOutfit = "";
  });
}

async function loadOutfits() {
  outfits = undefined;
  starterOutfits = [];
  if (!config?.components) return;
  const [list, starters] = await Promise.all([
    enabled("outfitsInEditor") ? post("appearance_get_outfits") : undefined,
    enabled("starterOutfits") && config.starterOutfits ? post("appearance_get_starter_outfits") : undefined,
  ]);
  outfits = list;
  starterOutfits = starters?.outfits ?? [];
}

function saveOutfit(request: { name: string } | { id: string }) {
  if (clothesOff()) return;
  const l = L();
  commit("save-outfit", async () => {
    // Lua reads the clothes the ped wears now: earlier changes must have landed
    const result = await post("appearance_save_outfit", request);
    outfits = result;
    if (result.success) {
      notice = "id" in request ? l.outfits.updated : l.outfits.saved;
      if ("name" in request) outfitName = "";
    } else error = l.outfits.errors[result.error ?? "failed"];
  });
}

function applyTattoo(remove: boolean) {
  const chosen = currentTattoo();
  if (!chosen || !tattoo) return;
  const opacity = tattoo.opacity;
  const l = L();
  commit(`tattoo:${chosen.name}`, async () => {
    const list = asList(appearance!.tattoos);
    if (remove) {
      const updated = withoutTattoo(list, chosen);
      await post("appearance_delete_tattoo", updated);
      appearance!.tattoos = updated;
      return;
    }
    const updated = withTattoo(list, chosen, opacity);
    const applied = await post("appearance_apply_tattoo", { tattoo: previewOf(chosen, opacity), updatedTattoos: updated });
    if (applied) appearance!.tattoos = updated;
    else error = l.editor.tattooDeclined;
  });
}

function clearTattoos() {
  commit("tattoo:clear", async () => {
    const updated = withoutTattoos(asList(appearance!.tattoos));
    await post("appearance_delete_tattoo", updated);
    appearance!.tattoos = updated;
    tattoo = undefined;
  });
}

function importFace(text: string) {
  const l = L();
  faceCode.text = text;
  const result = parseFaceCode(text, settings!);
  if (!result.ok) {
    const message = l.faceCode.errors[result.error];
    notice = result.field ? `${message} (${result.field})` : message;
    render();
    return;
  }
  const { face } = result;
  commit("face-import", async () => {
    Object.assign(appearance!, { headBlend: face.headBlend, faceFeatures: face.faceFeatures });
    await post("appearance_change_head_blend", face.headBlend);
    await post("appearance_change_face_feature", face.faceFeatures);
    if (config!.headOverlays) {
      appearance!.headOverlays = face.headOverlays;
      appearance!.eyeColor = face.eyeColor;
      await post("appearance_change_head_overlay", face.headOverlays);
      await post("appearance_change_eye_color", face.eyeColor);
      await changeHair(face.hair);
    }
    modal = "";
    notice = l.faceCode.imported;
  });
}

function copyFaceCode() {
  const area = root.querySelector<HTMLTextAreaElement>("[data-face-code]");
  if (!area) return;
  area.select();
  // CEF has no clipboard permission prompt: execCommand works inside the focused NUI frame
  const copied = document.execCommand("copy");
  notice = copied ? L().faceCode.copied : "";
  render();
}

// ---------------------------------------------------------------------------------------------------------------------
// Actions

async function save() {
  if (busy) return;
  const session = generation;
  busy = true;
  modal = "";
  error = "";
  render();
  try {
    await queue.flush();
    if (session !== generation) return;
    await post("appearance_save", appearance!);
    // Lua answers with appearance_hide
  } catch (failure) {
    if (session !== generation) return;
    busy = false;
    showError(failure, session);
  }
}

async function exit() {
  const session = generation;
  busy = true;
  modal = "";
  render();
  queue.cancel();
  await queue.settle();
  if (session !== generation) return;
  try {
    await post("appearance_exit");
  } catch (failure) {
    if (session !== generation) return;
    queue = createUpdates();
    busy = false;
    showError(failure, session);
  }
}

function back() {
  if (config?.enableExit) {
    modal = "exit";
    render();
  }
}

function setClothes(key: ClothesKey) {
  clothes = { ...clothes, [key]: !clothes[key] };
  if (clothes[key]) send(post("appearance_remove_clothes", key));
  else send(post("appearance_wear_clothes", { data: appearance!, key }));
  render();
}

function action(name: string) {
  const [verb, arg] = name.split(":");
  switch (verb) {
    case "save":
      modal = "save";
      return render();
    case "accept-save":
      return void save();
    case "back":
      return back();
    case "accept-exit":
    case "exit":
      return void exit();
    case "close-modal":
      modal = "";
      notice = "";
      return render();
    case "retry":
      error = "";
      return void open(lastDisplay);
    case "dismiss":
      error = "";
      return render();
    case "filter":
      selectedOnly = !selectedOnly;
      limit = BATCH;
      return render();
    case "owned-only":
      ownedOnly = !ownedOnly;
      limit = BATCH;
      return render();
    case "camera": {
      const key = arg as CameraKey;
      setCamera(key === camera && key !== "default" ? "default" : key);
      return render();
    }
    case "rotate":
      if (rotation === arg) {
        rotation = undefined;
        send(post("appearance_set_camera", "current"));
      } else {
        rotation = arg as "left" | "right";
        send(post("appearance_rotate_camera", rotation));
      }
      return render();
    case "turn-around":
      return send(post("appearance_turn_around"));
    case "light":
      light = !light;
      send(post("appearance_set_light", { enabled: light }));
      return render();
    case "pose":
      pose = CAMERA_POSES[(CAMERA_POSES.indexOf(pose) + 1) % CAMERA_POSES.length];
      send(post("appearance_set_pose", { pose }));
      return render();
    case "clothes":
      return setClothes(arg as ClothesKey);
    case "randomize":
      return randomize();
    case "random-outfit":
      return randomOutfit();
    case "update-outfit":
      return saveOutfit({ id: updateTarget });
    case "tattoo-apply":
      return applyTattoo(false);
    case "tattoo-delete":
      return applyTattoo(true);
    case "tattoo-clear":
      return clearTattoos();
    case "face-open":
      modal = "face";
      notice = "";
      faceCode = { mode: "export", text: createFaceCode(appearance!) };
      return render();
    case "face":
      notice = "";
      faceCode = arg === "export" ? { mode: "export", text: createFaceCode(appearance!) } : { mode: "import", text: "" };
      return render();
    case "face-copy":
      return copyFaceCode();
    case "face-apply":
      return importFace(root.querySelector<HTMLTextAreaElement>("[data-face-code]")?.value ?? "");
  }
}

let batchObserver: IntersectionObserver | undefined;

function bind() {
  root.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => (b.onclick = () => navigate(b.dataset.tab as TabId)));
  root.querySelectorAll<HTMLButtonElement>("[data-section]").forEach((b) => (b.onclick = () => chooseSection(b.dataset.section!)));
  root.querySelectorAll<HTMLButtonElement>("[data-choice]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!busy) choose(b.dataset.choice!);
      }),
  );
  root.querySelectorAll<HTMLButtonElement>("[data-action]").forEach((b) => (b.onclick = () => action(b.dataset.action!)));

  const search = root.querySelector<HTMLInputElement>("[data-search]");
  if (search)
    search.oninput = () => {
      query = search.value;
      limit = BATCH;
      render();
    };

  const name = root.querySelector<HTMLInputElement>("[data-outfit-name]");
  if (name) name.oninput = () => (outfitName = name.value);
  // Kept across renders (an import error re-renders the dialog)
  const code = root.querySelector<HTMLTextAreaElement>("[data-face-code]:not([readonly])");
  if (code) code.oninput = () => (faceCode.text = code.value);
  const form = root.querySelector<HTMLFormElement>("[data-form=save-outfit]");
  if (form)
    form.onsubmit = (event) => {
      event.preventDefault();
      saveOutfit({ name: outfitName.trim() });
    };

  root.querySelectorAll<HTMLInputElement>("[data-range]").forEach((input) => {
    const min = Number(input.min),
      max = Number(input.max),
      step = Number(input.step);
    input.oninput = () => {
      const value = Number(input.value);
      input.style.setProperty("--fill", `${((value - min) / (max - min || 1)) * 100}%`);
      input.parentElement!.querySelector("output")!.textContent = rangeText(value, min, max, step);
    };
    input.onchange = () => setRange(input.dataset.range!, Number(input.value));
  });

  batchObserver?.disconnect();
  const more = root.querySelector(".more");
  if (more) {
    batchObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        batchObserver?.disconnect();
        limit += BATCH;
        render();
      },
      { root: root.querySelector(".content"), rootMargin: "200px 0px" },
    );
    batchObserver.observe(more);
  }

  const space = root.querySelector<HTMLElement>(".camera-space");
  if (space) bindOrbit(space, () => busy || modal !== "", () => enabled("cameraTurnPed"));
}

// A thumbnail that fails to load (missing files are normal) leaves the card's text and icon
root.addEventListener(
  "error",
  (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement) {
      const src = target.getAttribute("src");
      if (src) failedImages.add(src);
      target.remove();
    }
  },
  true,
);
root.addEventListener(
  "load",
  (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement) target.closest(".tile")?.setAttribute("data-image-ready", "");
  },
  true,
);

// ---------------------------------------------------------------------------------------------------------------------
// Messages

let lastDisplay: DisplayPayload = { asynchronous: false };

async function open(payload: DisplayPayload) {
  lastDisplay = payload;
  generation++;
  const opening = generation;
  queue.cancel();
  queue = createUpdates();
  features = payload.features;
  config = settings = appearance = initial = undefined;
  error = notice = "";
  busy = false;
  modal = "";
  camera = "default";
  rotation = undefined;
  light = payload.camera?.light ?? true;
  pose = payload.camera?.pose ?? "none";
  clothes = { ...NO_CLOTHES_OFF };
  ownedOnly = false;
  wornOutfit = updateTarget = outfitName = "";
  outfits = undefined;
  starterOutfits = [];
  // Never hold NUI focus invisibly: the bundled English stands in until the server's locales arrive
  visible = true;
  render();

  try {
    let data: { config: CustomizationConfig; appearanceData: PedAppearance };
    if (payload.asynchronous) {
      settings = (await post("appearance_get_settings")).appearanceSettings;
      data = await post("appearance_get_data");
    } else {
      const [limits, result] = await Promise.all([post("appearance_get_settings"), post("appearance_get_data")]);
      settings = limits.appearanceSettings;
      data = result;
    }
    if (opening !== generation) return;
    config = data.config;
    appearance = data.appearanceData;
    initial = structuredClone(appearance);
    await loadOutfits().catch(console.error);
    if (opening !== generation) return;
    const first = TABS.find(allowedTab);
    if (first) navigate(first);
    else render();
  } catch (failure) {
    if (opening !== generation) return;
    console.error(failure);
    config = undefined;
    error = L().editor.loadFailed;
    render();
  }
}

function hide() {
  visible = false;
  generation++;
  queue.cancel();
  batchObserver?.disconnect();
  config = settings = appearance = initial = undefined;
  modal = "";
  render();
}

window.addEventListener("message", (event: MessageEvent) => {
  const message = event.data as { type?: string; payload?: unknown } | null;
  if (message?.type === "appearance_display") void open((message.payload ?? { asynchronous: false }) as DisplayPayload);
  else if (message?.type === "appearance_hide") hide();
});

window.addEventListener("keydown", (event) => {
  if (!visible || busy || !config) return;
  const key = event.key.toLowerCase();
  // A held Enter would open the save dialog and then press its focused Accept button
  if (key === "enter" && event.repeat) {
    event.preventDefault();
    return;
  }

  if (modal) {
    if (key === "escape") {
      event.preventDefault();
      modal = "";
      notice = "";
      render();
    } else if (key === "tab") {
      const controls = Array.from(root.querySelectorAll<HTMLElement>(".modal button, .modal textarea"));
      const current = controls.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();
      controls[(current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
    }
    return;
  }
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
    if (key === "escape") (event.target as HTMLElement).blur();
    return;
  }

  if (key === "q" || key === "e") {
    event.preventDefault();
    cycle(key === "q" ? -1 : 1);
  } else if (key === "a" || key === "d") {
    send(post(key === "a" ? "rotate_left" : "rotate_right"));
  } else if (key === "r") {
    randomize();
  } else if (key === "t") {
    randomOutfit();
  } else if (key === "escape") {
    event.preventDefault();
    back();
  } else if (key === "enter" && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    modal = "save";
    render();
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Start-up

async function fetchLocales() {
  for (let attempt = 1; attempt <= LOCALES_MAX_ATTEMPTS; attempt++) {
    try {
      const result = await post("appearance_get_locales");
      if (result) {
        locales = result;
        if (visible) render();
        return;
      }
    } catch (failure) {
      console.error(`Failed to fetch locales (attempt ${attempt}/${LOCALES_MAX_ATTEMPTS})`, failure);
    }
    if (attempt < LOCALES_MAX_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
  }
  console.error("Failed to fetch locales, using English");
}

async function start() {
  if (import.meta.env.DEV) {
    // Dev server outside the game: the shared mock answers the callbacks and opens the menu once the UI is ready.
    // Dynamic so the mock and its captured data stay out of the production bundle.
    const { installMockNui } = await import("@illenium-appearance/contract/mock");
    installMockNui({ variant: VARIANT, autoDisplay: true });
  }
  void fetchLocales();
  post("get_theme_configuration").then(applyTheme).catch(console.error);
  // The message handlers above are registered: Lua may now send appearance_display
  await post("appearance_ui_ready", { variant: VARIANT, version, features: SUPPORTED_FEATURES });
}

start().catch(console.error);
