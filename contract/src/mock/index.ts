import type {
  AppearanceSettings,
  CustomizationConfig,
  PedAppearance,
  PedComponent,
  PedProp,
  Tattoo,
} from "../appearance";
import type { DraftNotice, EditorMenu } from "../api2";
import type { Locales } from "../locales";
import type { IllumeTheme, ThemeConfiguration } from "../theme";
import type { ThumbnailSettings } from "../thumbnails";
import type { ClothingItemsMode, ClothingItemsSettings } from "../clothingItems";
import {
  UI_FEATURES,
  type ApplyTattooRequest,
  type DisplayPayload,
  type NuiCallbackName,
  type NuiMessage,
  type NuiRequest,
  type NuiResponse,
  type UIFeature,
  type UIFeatureFlags,
  type UIReadyRequest,
} from "../nui";
import capture from "./data.json";
import { editorOutfitHandlers } from "./outfits";
import { mockClothingItems } from "./clothingItems";
import { api2Handlers, type MockPed } from "./api2";
import { menuConfig, realisticLook, realisticSettings } from "./realistic";
import { SCENE_MARKUP } from "./scene";

/** Responses captured from a running server (illenium-appearance on a freemode ped, every section enabled) */
export const mockData = capture as unknown as {
  get_theme_configuration: ThemeConfiguration;
  appearance_get_locales: Locales;
  appearance_get_settings: { appearanceSettings: AppearanceSettings };
  appearance_get_data: {
    config: CustomizationConfig;
    appearanceData: PedAppearance;
  };
};

type Handler<K extends NuiCallbackName> = (
  request: NuiRequest<K>,
) => NuiResponse<K> | Promise<NuiResponse<K>>;
export type MockHandlers = { [K in NuiCallbackName]?: Handler<K> };

export interface MockNuiOptions {
  /** Variant `appearance_get_ui` answers with */
  variant?: string;
  /** Host the callbacks are posted to; also returned by the GetParentResourceName the mock installs */
  resourceName?: string;
  /** Features the "server" enables; display() sends the ones the variant also reported, like the Lua side */
  serverFeatures?: UIFeature[];
  /** Send appearance_display as soon as the variant calls appearance_ui_ready */
  autoDisplay?: boolean;
  /** Replace or add callback handlers */
  handlers?: MockHandlers;
  /** Artificial response delay in ms */
  latency?: number;
  /** Callbacks that fail (HTTP 500), as when Lua throws */
  failing?: string[];
  /** How many outfits and owned pieces the character has (default "some") */
  amount?: "none" | "some" | "many";
  /** appearanceSettings.thumbnails the mock answers with (default: placeholder images); null for none */
  thumbnails?: ThumbnailSettings | null;
  /** appearanceSettings.clothingItems while feature clothingItems is negotiated (default: a shop visit); null for none */
  clothingItems?: ClothingItemsSettings | null;
  /** NUI API 2: the editor appearance_display opens (default "creation"); its sections follow the resource's menus */
  menu?: EditorMenu;
  /** NUI API 2: appearance_display.draft (feature drafts) */
  draft?: DraftNotice;
  /** NUI API 2: accounts of the quote (default cash and bank) */
  accounts?: string[];
  /** false: answer like a 6.x resource (no `api`, `menu`, `draft` in appearance_display) */
  api2?: boolean;
  /** Settings with in-game shapes (slot sizes, palettes, slider bounds, sample tattoos) instead of the raw capture */
  realistic?: boolean;
  /** Illume theme get_theme_configuration answers with (the active theme's `illume` table) */
  theme?: IllumeTheme;
  /** Size of the interface get_theme_configuration answers with (default 1) */
  scale?: number;
  /** A backdrop behind the page for screenshots: the reference's noon snow or night city, with a stand-in ped */
  scene?: "bright" | "dark";
}

export interface MockNuiCall {
  name: string;
  data: unknown;
}

export interface MockNui {
  /** Every callback posted so far, in order */
  readonly calls: MockNuiCall[];
  /** What the variant reported through appearance_ui_ready */
  readonly uiReady: UIReadyRequest | undefined;
  /** Sends a Lua -> NUI message the way SendNuiMessage does */
  send(message: NuiMessage): void;
  /** Opens the menu (appearance_display) with negotiated features unless given */
  display(payload?: Partial<DisplayPayload>): void;
  /** Closes the menu (appearance_hide) */
  hide(): void;
  /** Feature flags appearance_display carries for the current variant */
  features(): UIFeatureFlags;
  /** Restores the original fetch */
  uninstall(): void;
}

declare global {
  interface Window {
    __NUI_MOCK__?: MockNui;
  }
}

const clone = <T>(value: T): T => structuredClone(value);

/** appearance_apply_tattoo: a purchase { tattoo, updatedTattoos }, else a plain list (hair fade) */
const isPurchase = (request: ApplyTattooRequest): request is Extract<ApplyTattooRequest, { tattoo: Tattoo }> =>
  !Array.isArray(request.tattoo) && typeof request.tattoo === "object" && request.tattoo !== null && "name" in request.tattoo;

// Placeholder clothing images: an inline SVG per component drawable/texture. Prop URLs point nowhere, so props show the
// fallback (drawable numbers) the UI must render when an image fails to load.
const PLACEHOLDER_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'>" +
  "<rect width='96' height='96' rx='10' fill='#1f2633'/>" +
  "<path d='M34 18l-16 10 7 13 7-4v37h32V37l7 4 7-13-16-10c-2 5-7 8-14 8s-12-3-14-8z' fill='#5a6f93'/>" +
  "<text x='8' y='16' font-family='sans-serif' font-size='11' fill='#9fb0cc'>{id}{textureSuffix}</text></svg>";

export const MOCK_THUMBNAILS: ThumbnailSettings = {
  component:
    "data:image/svg+xml," +
    encodeURIComponent(PLACEHOLDER_SVG).replace(/%7B(\w+)%7D/g, "{$1}"),
  prop: "https://cfx-nui-illenium-appearance/thumbnails/male/prop/{id}/{drawable}_{texture}.webp",
  perTexture: true,
};

/** Mock options from a page's query string (dev server, built pages): mockMenu, mockDraft, mockApi, mockScene, ... */
export function mockOptionsFromUrl(search: string, read: (key: string) => string | null = (key) => new URLSearchParams(search).get(key)): MockNuiOptions {
  const options: MockNuiOptions = {};
  const menu = read("mockMenu");
  if (menu) options.menu = menu;
  if (read("mockDraft") === "1") options.draft = { savedAt: Math.floor(Date.now() / 1000) - 7 * 60 };
  if (read("mockApi") === "6") options.api2 = false;
  if (read("mockRealistic") === "0") options.realistic = false;
  // Like Lua with Config.Thumbnails.enabled = false: no image features, the grids show numbers
  if (read("mockThumbnails") === "off") {
    options.thumbnails = null;
    options.serverFeatures = UI_FEATURES.filter((feature) => feature !== "thumbnailApi" && feature !== "thumbnails");
  }
  const scene = read("mockScene");
  if (scene === "bright" || scene === "dark") options.scene = scene;
  const light = read("mockLight");
  const accent = read("mockAccent");
  if (light === "day" || light === "night" || accent) {
    options.theme = { ...(light === "day" || light === "night" ? { light } : {}), ...(accent ? { accent: `#${accent.replace(/^#/, "")}` } : {}) };
  }
  const scale = Number(read("mockScale"));
  if (scale > 0) options.scale = scale;
  const accounts = read("mockAccounts");
  if (accounts) options.accounts = accounts.split(",").filter(Boolean);
  const amount = read("mockAmount");
  if (amount === "none" || amount === "some" || amount === "many") options.amount = amount;
  const latency = Number(read("mockLatency"));
  if (latency > 0) options.latency = latency;
  const failing = read("mockFail");
  if (failing) options.failing = failing.split(",").filter(Boolean);
  const items = read("mockClothingItems");
  if (items === "off") options.clothingItems = null;
  else if (items) options.clothingItems = mockClothingItems(items as ClothingItemsMode, options.amount);
  return options;
}

function showScene(scene: "bright" | "dark"): void {
  const mount = () => {
    if (document.getElementById("mock-scene")) return;
    const host = document.createElement("div");
    host.id = "mock-scene";
    host.setAttribute("aria-hidden", "true");
    host.innerHTML =
      "<style>#mock-scene{position:fixed;inset:0;pointer-events:none}#mock-scene .mock-scene{position:fixed;inset:0;overflow:hidden}" +
      "#mock-scene .mock-scene i{position:absolute;display:block}#mock-scene .mock-ped{position:fixed;left:50%;transform:translateX(-50%);" +
      // The game's own picture keeps its size when the interface gets another one
      "bottom:calc(58px / var(--il-scale, 1));height:calc(880px / var(--il-scale, 1));filter:drop-shadow(0 0 18px rgba(0,0,0,.45))}" +
      `#mock-scene .mock-scene.${scene === "bright" ? "dark" : "bright"}{display:none}</style>` +
      SCENE_MARKUP;
    document.body.prepend(host);
  };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
}

interface DefaultHandlerOptions {
  variant: string;
  onReady: (request: UIReadyRequest) => void;
  thumbnails: ThumbnailSettings | null;
  clothingItems: () => ClothingItemsSettings | undefined;
  menu: EditorMenu;
  accounts: string[];
  realistic: boolean;
  theme: IllumeTheme | undefined;
  scale: number | undefined;
  onDiscardDraft: () => void;
  onWear: () => void;
  amount: "none" | "some" | "many";
}

const defaultHandlers = ({
  variant,
  onReady,
  thumbnails,
  clothingItems,
  menu,
  accounts,
  realistic,
  theme,
  scale = 1,
  onDiscardDraft,
  onWear,
  amount,
}: DefaultHandlerOptions): MockHandlers => {
  const captured = mockData.appearance_get_settings.appearanceSettings;
  const appearanceSettings: AppearanceSettings = {
    ...(realistic ? realisticSettings(captured) : captured),
    ...(thumbnails ? { thumbnails } : {}),
  };
  // Like Lua: clothingItems only while the feature is active
  const currentSettings = (): AppearanceSettings => {
    const items = clothingItems();
    return clone(items ? { ...appearanceSettings, clothingItems: items } : appearanceSettings);
  };
  const look = realistic ? realisticLook(clone(mockData.appearance_get_data.appearanceData)) : clone(mockData.appearance_get_data.appearanceData);
  // The mock "ped": what the change, outfit and random clothes callbacks change; the quote compares it with `initial`
  const ped: MockPed = { current: clone(look), initial: clone(look) };
  const setSlot = (component?: PedComponent, prop?: PedProp) => {
    if (component)
      ped.current.components = [...ped.current.components.filter((c) => c.component_id !== component.component_id), component];
    if (prop) ped.current.props = [...ped.current.props.filter((p) => p.prop_id !== prop.prop_id), prop];
  };

  const themeConfiguration = { ...clone(mockData.get_theme_configuration), scale };
  if (theme) {
    themeConfiguration.themes = themeConfiguration.themes.map((entry) =>
      entry.id === themeConfiguration.currentTheme ? { ...entry, illume: theme } : entry,
    );
  }

  return {
    appearance_get_ui: () => ({ variant }),
    appearance_ui_ready: (request) => {
      onReady(request);
      return 1;
    },
    get_theme_configuration: () => clone(themeConfiguration),
    appearance_get_locales: () => clone(mockData.appearance_get_locales),
    appearance_get_settings: () => ({
      appearanceSettings: currentSettings(),
    }),
    appearance_change_model: (model) => {
      ped.current = { ...clone(look), model };
      ped.initial = clone(ped.current);
      return { appearanceSettings: currentSettings(), appearanceData: clone(ped.current) };
    },
    appearance_change_component: ({ component_id, drawable, texture }: PedComponent) => {
      setSlot({ component_id, drawable, texture });
      return clone(appearanceSettings.components.find((c) => c.component_id === component_id)!);
    },
    appearance_change_prop: ({ prop_id, drawable, texture }: PedProp) => {
      setSlot(undefined, { prop_id, drawable, texture });
      return clone(appearanceSettings.props.find((p) => p.prop_id === prop_id)!);
    },
    appearance_change_hair: (hair) => {
      ped.current.hair = hair;
      return clone(appearanceSettings.hair);
    },
    appearance_apply_tattoo: (request) => {
      ped.current.tattoos = isPurchase(request) ? request.updatedTattoos : request;
      return true;
    },
    appearance_delete_tattoo: (tattoos) => {
      ped.current.tattoos = tattoos;
      return 1;
    },
    ...editorOutfitHandlers(currentSettings, mockData.appearance_get_data, ped, menu, amount),
    // After the outfit handlers: each editor opens with its own sections, on the look the visit starts from
    appearance_get_data: () => {
      ped.initial = clone(ped.current);
      return { config: menuConfig(mockData.appearance_get_data.config, menu), appearanceData: clone(ped.current) };
    },
    ...api2Handlers({ menu, accounts, ped, settings: currentSettings, onDiscard: onDiscardDraft, onWear }),
  };
};

/**
 * Stands in for the game: answers NUI callbacks (fetch to https://<resource>/<name>) with captured data and sends
 * Lua -> NUI messages. Install it before the variant's first fetch (dev entry point or an injected script).
 */
export function installMockNui(options: MockNuiOptions = {}): MockNui {
  const {
    variant = "default",
    resourceName = "illenium-appearance",
    serverFeatures = [...UI_FEATURES],
    autoDisplay = false,
    latency = 0,
    failing = [],
    amount = "some",
    thumbnails = MOCK_THUMBNAILS,
    menu = "creation",
    clothingItems = mockClothingItems(menu === "wardrobe" ? "wardrobe" : menu === "clothing" ? "shop" : "free", amount),
    accounts = ["cash", "bank"],
    api2 = true,
    realistic = true,
  } = options;

  const calls: MockNuiCall[] = [];
  let uiReady: UIReadyRequest | undefined;
  let draft = options.draft;

  if (options.scene) showScene(options.scene);

  const features = (): UIFeatureFlags => {
    const flags: UIFeatureFlags = {};
    for (const feature of UI_FEATURES) {
      flags[feature] =
        serverFeatures.includes(feature) &&
        !!uiReady?.features.includes(feature) &&
        // Like Lua: clothing items only when Config.ClothingItems is enabled (mockClothingItems=off: a classic paid shop)
        (feature !== "clothingItems" || clothingItems !== null) &&
        // Like Lua: staff mode belongs to the clothing stores
        (feature !== "staffMode" || menu === "clothing") &&
        // Like Lua: more than one account to offer
        (feature !== "paymentAccounts" || accounts.length > 1);
    }
    return flags;
  };

  const send = (message: NuiMessage) => window.postMessage(message, "*");
  const display = (payload: Partial<DisplayPayload> = {}) =>
    send({
      type: "appearance_display",
      payload: {
        asynchronous: false,
        camera: { light: true, pose: "none" },
        features: features(),
        // light: the game clock at open; the screenshot scenes stand for noon (day) and night
        ...(api2 ? { api: 2 as const, menu, light: options.scene === "bright" ? ("day" as const) : ("night" as const), ...(draft ? { draft } : {}) } : {}),
        ...payload,
      },
    });
  const hide = () => send({ type: "appearance_hide", payload: {} });

  const handlers: MockHandlers = {
    ...defaultHandlers({
      variant,
      onReady: (request) => {
        uiReady = request;
        if (autoDisplay) display();
      },
      thumbnails,
      clothingItems: () => (clothingItems && features().clothingItems ? clothingItems : undefined),
      menu,
      accounts,
      realistic,
      theme: options.theme,
      scale: options.scale,
      onDiscardDraft: () => {
        draft = undefined;
      },
      onWear: () => hide(),
      amount,
    }),
    ...options.handlers,
  };

  const originalFetch = window.fetch;

  window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(
      input instanceof Request ? input.url : input.toString(),
      window.location.href,
    );
    if (url.protocol !== "https:" || url.host !== resourceName)
      return originalFetch(input, init);

    const name = url.pathname.slice(1);
    const body = input instanceof Request ? await input.text() : init?.body;
    const data =
      typeof body === "string" && body !== "" ? JSON.parse(body) : {};
    calls.push({ name, data });

    if (latency > 0)
      await new Promise((resolve) => setTimeout(resolve, latency));

    if (failing.includes(name)) return new Response("mock: set to fail", { status: 500 });

    const handler = handlers[name as NuiCallbackName] as
      ((request: unknown) => unknown) | undefined;
    // Lua callbacks of this resource without a mock handler answer cb(1)
    const response = handler ? await handler(data) : 1;
    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  window.GetParentResourceName = () => resourceName;

  const mock: MockNui = {
    calls,
    get uiReady() {
      return uiReady;
    },
    send,
    display,
    hide,
    features,
    uninstall: () => {
      window.fetch = originalFetch;
      delete window.__NUI_MOCK__;
    },
  };

  window.__NUI_MOCK__ = mock;
  return mock;
}
