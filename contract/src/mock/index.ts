import type {
  AppearanceSettings,
  CustomizationConfig,
  PedAppearance,
  PedComponent,
  PedProp,
} from "../appearance";
import type { Locales } from "../locales";
import type { ThemeConfiguration } from "../theme";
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

const defaultHandlers = (
  variant: string,
  onReady: (request: UIReadyRequest) => void,
): MockHandlers => {
  const { appearanceSettings } = mockData.appearance_get_settings;

  return {
    appearance_get_ui: () => ({ variant }),
    appearance_ui_ready: (request) => {
      onReady(request);
      return 1;
    },
    get_theme_configuration: () => clone(mockData.get_theme_configuration),
    appearance_get_locales: () => clone(mockData.appearance_get_locales),
    appearance_get_settings: () => clone(mockData.appearance_get_settings),
    appearance_get_data: () => clone(mockData.appearance_get_data),
    appearance_change_model: (model) => ({
      appearanceSettings: clone(appearanceSettings),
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
    serverFeatures = UI_FEATURES.filter(
      (feature) => feature !== "clothingItems" && feature !== "outfitsInEditor",
    ),
    autoDisplay = false,
    latency = 0,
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
      payload: { asynchronous: false, features: features(), ...payload },
    });
  const hide = () => send({ type: "appearance_hide", payload: {} });

  const handlers: MockHandlers = {
    ...defaultHandlers(variant, (request) => {
      uiReady = request;
      if (autoDisplay) display();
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
