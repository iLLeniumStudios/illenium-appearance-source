/**
 * The resolved `ui.*` theme as the NUI receives it. Pure: no React, DOM, FiveM or zod, so NUIs that only need
 * the type and the fallback values do not bundle the tunables machinery.
 */

/**
 * Scene lighting: `day` raises the window faces and plates so text stays readable over bright scenes. `auto` follows
 * the game clock (the client sends the resolved `day`/`night`; a page outside the game treats `auto` as night).
 */
export const THEME_LIGHTS = ["auto", "day", "night"] as const;
export type ThemeLight = (typeof THEME_LIGHTS)[number];

export const THEME_DENSITIES = ["compact", "comfortable", "spacious"] as const;
export type ThemeDensity = (typeof THEME_DENSITIES)[number];

/** `#rrggbb`. */
export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const RADIUS_RANGE = { min: 0, max: 8 } as const;
export const SCALE_RANGE = { min: 0.6, max: 1.3 } as const;
export const FONT_SCALE_RANGE = { min: 0.8, max: 1.5 } as const;
export const PANEL_OPACITY_RANGE = { min: 0.5, max: 1 } as const;

/** Game hours (inclusive start, exclusive end) that count as daylight for `light: "auto"`. */
export const DAYLIGHT_HOURS = { from: 7, to: 20 } as const;

/** Values of the `ui.*` tunables (all `client: true`), sent by the resource client in the `theme` NUI message. */
export interface UiTheme {
  /** Day/night plates; `auto` follows the game clock. */
  readonly light: ThemeLight;
  /** Neon accent, `#rrggbb`: the one hue of focus, selection, the window key tab and new notifications. */
  readonly accent: string;
  /** Corner radius of windows in px (controls derive smaller radii). */
  readonly radius: number;
  /** Size of the whole interface, on top of the size of the screen. */
  readonly scale: number;
  /** Multiplier of every font size. */
  readonly fontScale: number;
  /** Spacing scale of panels, lists and controls. */
  readonly density: ThemeDensity;
  /** Opacity of window faces at night (the game shows through below 1); daylight adds 0.02. */
  readonly panelOpacity: number;
  /** Transitions and entrance animations; off leaves 120 ms fades only. */
  readonly animations: boolean;
}

/** Tunable defaults (the semi-serious look); also what a NUI shows before the client pushes its theme. */
export const THEME_DEFAULTS: UiTheme = {
  light: "auto",
  accent: "#9d86ff",
  radius: 4,
  scale: 1,
  fontScale: 1,
  density: "comfortable",
  panelOpacity: 0.7,
  animations: true,
};

/** The light a page applies: `auto` resolves from the game hour, or night when the hour is unknown. */
export function resolveLight(light: ThemeLight, hour?: number): "day" | "night" {
  if (light !== "auto") return light;
  if (hour === undefined) return "night";
  return hour >= DAYLIGHT_HOURS.from && hour < DAYLIGHT_HOURS.to ? "day" : "night";
}
