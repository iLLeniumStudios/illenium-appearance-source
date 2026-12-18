import type {
  AppearanceSettings,
  CustomizationConfig,
  PedAppearance,
  PedComponent,
  PedProp,
} from "../appearance";
import type { Locales } from "../locales";
import type { ThemeConfiguration } from "../theme";
import type { ThumbnailSettings } from "../thumbnails";
import type { ClothingItemsSettings } from "../clothingItems";
import {
  UI_FEATURES,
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
  /** appearanceSettings.thumbnails the mock answers with (default: placeholder images); null for none */
  thumbnails?: ThumbnailSettings | null;
  /** appearanceSettings.clothingItems while feature clothingItems is negotiated (default: a shop visit); null for none */
  clothingItems?: ClothingItemsSettings | null;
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

const defaultHandlers = (
  variant: string,
  onReady: (request: UIReadyRequest) => void,
  thumbnails: ThumbnailSettings | null,
  clothingItems: () => ClothingItemsSettings | undefined,
): MockHandlers => {
  const appearanceSettings: AppearanceSettings = {
    ...mockData.appearance_get_settings.appearanceSettings,
    ...(thumbnails ? { thumbnails } : {}),
  };
  // Like Lua: clothingItems only while the feature is active
  const currentSettings = (): AppearanceSettings => {
    const items = clothingItems();
    return clone(items ? { ...appearanceSettings, clothingItems: items } : appearanceSettings);
  };

  return {
    appearance_get_ui: () => ({ variant }),
    appearance_ui_ready: (request) => {
      onReady(request);
      return 1;
    },
    get_theme_configuration: () => clone(mockData.get_theme_configuration),
    appearance_get_locales: () => clone(mockData.appearance_get_locales),
    appearance_get_settings: () => ({
      appearanceSettings: currentSettings(),
    }),
    appearance_get_data: () => clone(mockData.appearance_get_data),
    appearance_change_model: (model) => ({
      appearanceSettings: currentSettings(),
      appearanceData: {
        ...clone(mockData.appearance_get_data.appearanceData),
        model,
      },
    }),
    appearance_change_component: (component: PedComponent) =>
      clone(
        appearanceSettings.components.find(
          (c) => c.component_id === component.component_id,
        )!,
      ),
    appearance_change_prop: (prop: PedProp) =>
      clone(appearanceSettings.props.find((p) => p.prop_id === prop.prop_id)!),
    appearance_change_hair: () => clone(appearanceSettings.hair),
    appearance_apply_tattoo: () => true,
    ...editorOutfitHandlers(appearanceSettings, mockData.appearance_get_data),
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
    thumbnails = MOCK_THUMBNAILS,
    clothingItems = mockClothingItems(),
  } = options;

  const calls: MockNuiCall[] = [];
  let uiReady: UIReadyRequest | undefined;

  const features = (): UIFeatureFlags => {
    const flags: UIFeatureFlags = {};
    for (const feature of UI_FEATURES) {
      flags[feature] =
        serverFeatures.includes(feature) &&
        !!uiReady?.features.includes(feature);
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
        ...payload,
      },
    });
  const hide = () => send({ type: "appearance_hide", payload: {} });

  const handlers: MockHandlers = {
    ...defaultHandlers(
      variant,
      (request) => {
        uiReady = request;
        if (autoDisplay) display();
      },
      thumbnails,
      () => (clothingItems && features().clothingItems ? clothingItems : undefined),
    ),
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
