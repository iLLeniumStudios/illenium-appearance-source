/**
 * Theme tokens (Illume round 3, see packages/ui/DESIGN.md). `tokens` holds the static design values for code that
 * cannot read CSS variables (canvas, inline SVG); `themeVars` turns a {@link UiTheme} into the CSS custom properties
 * the stylesheet reads. Derived colours are computed here rather than with CSS `color-mix()`, which FiveM's CEF
 * (Chromium 103) does not support.
 */
import {
  FONT_SCALE_RANGE,
  HEX_COLOR,
  PANEL_OPACITY_RANGE,
  RADIUS_RANGE,
  resolveLight,
  SCALE_RANGE,
  THEME_DEFAULTS,
  THEME_DENSITIES,
  THEME_LIGHTS,
  type ThemeDensity,
  type UiTheme,
} from "./defaults";

/** Static design tokens; the CSS block in styles/index.css carries the same values. */
export const tokens = {
  color: {
    ink: "#0c0e14",
    plate: "#040509",
    text: "#f4f5f8",
    textMuted: "#dde0e8",
    textSubtle: "#cbcfda",
    primaryPlate: "#eceef4",
    onPrimaryPlate: "#0c0e14",
    success: "#3fcf86",
    warning: "#f2b04a",
    danger: "#ff6074",
    dangerSolid: "#d33a4f",
    info: "#6cc2ff",
  },
  /** Alphas of the ink face, the local plates and sunken controls, by light. */
  alpha: {
    night: { face: 0.7, plate: 0.5, sunken: 0.55, slot: 0.45 },
    day: { face: 0.72, plate: 0.62, sunken: 0.62, slot: 0.55 },
  },
  font: {
    body: '"Barlow", "Segoe UI", system-ui, sans-serif',
    display: '"Barlow Semi Condensed", "Barlow", sans-serif',
    mono: '"JetBrains Mono", Consolas, monospace',
  },
  /** Font sizes in px at 1080p (before `fontScale`). */
  fontSize: { label: 11, metaSm: 12, meta: 13, body: 14.5, title: 17, titleLg: 20, display: 28, hud: 48 },
  /** Spacing steps in px (multiplied by the density). */
  space: { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32 },
  radius: { key: 2, control: 3, window: 4 },
  /** Chamfer of the key tab and the selected element (top-right corner), px. */
  cut: 7,
  motion: {
    ease: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
    easeIn: "cubic-bezier(0.4, 0, 1, 1)",
    /** ms */
    duration: 140,
    enter: 220,
    exit: 120,
    window: 200,
    menu: 140,
    stagger: 24,
    /** A new notification keeps its lit edge this long before resting. */
    newEdge: 1400,
    /** Reduced motion: opacity only. */
    reduced: 120,
  },
  textShadow: "0 1px 1px rgba(0, 0, 0, 0.5)",
} as const;

type Rgb = readonly [number, number, number];

function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

/** Mixes `color` toward `target` by `amount` (0..1). */
function mix([r, g, b]: Rgb, [tr, tg, tb]: Rgb, amount: number): Rgb {
  return [r + (tr - r) * amount, g + (tg - g) * amount, b + (tb - b) * amount];
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function luminance(hex: string): number {
  const linear = (channel: number): number => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG contrast ratio of two colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const ON_LIGHT = "#04121a";
const ON_DARK = "#ffffff";

/** The more readable text colour on `background`. */
export function readableOn(background: string): string {
  return contrastRatio(background, ON_DARK) >= contrastRatio(background, ON_LIGHT) ? ON_DARK : ON_LIGHT;
}

function inRange(value: unknown, range: { readonly min: number; readonly max: number }): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= range.min && value <= range.max;
}

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

/**
 * The theme a NUI applies for a received `theme` payload: every invalid or missing field falls back to its default.
 */
export function normalizeTheme(input: unknown): UiTheme {
  if (typeof input !== "object" || input === null) return THEME_DEFAULTS;
  const raw: Partial<Record<keyof UiTheme, unknown>> = input;
  const d = THEME_DEFAULTS;
  return {
    light: isOneOf(THEME_LIGHTS, raw.light) ? raw.light : d.light,
    accent: typeof raw.accent === "string" && HEX_COLOR.test(raw.accent) ? raw.accent.toLowerCase() : d.accent,
    radius: inRange(raw.radius, RADIUS_RANGE) ? Math.round(raw.radius) : d.radius,
    scale: inRange(raw.scale, SCALE_RANGE) ? raw.scale : d.scale,
    fontScale: inRange(raw.fontScale, FONT_SCALE_RANGE) ? raw.fontScale : d.fontScale,
    density: isOneOf(THEME_DENSITIES, raw.density) ? raw.density : d.density,
    panelOpacity: inRange(raw.panelOpacity, PANEL_OPACITY_RANGE) ? raw.panelOpacity : d.panelOpacity,
    animations: typeof raw.animations === "boolean" ? raw.animations : d.animations,
  };
}

interface AccentFamily {
  /** Fill of checked controls and the key cap to press. */
  readonly solid: string;
  /** Accent text (on plates only). */
  readonly text: string;
  readonly on: string;
  /** Selected-row plate, rgb. */
  readonly selected: Rgb;
}

/** Hand-tuned families of the approved hues (DESIGN.md); any other `ui.accent` is derived. */
const ACCENT_PRESETS: Readonly<Record<string, AccentFamily>> = {
  "#9d86ff": { solid: "#6a58f5", text: "#b9adff", on: "#ffffff", selected: [24, 20, 44] },
  "#4fd8ff": { solid: "#38c8f0", text: "#86e3ff", on: "#04121a", selected: [8, 26, 36] },
};

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const PLATE: Rgb = [4, 5, 9];
/** Ink face composited over a bright scene: the darkest backdrop accent text must still read on. */
const TEXT_BACKDROP = "#3d3f45";

function deriveAccent(accent: Rgb, hex: string): AccentFamily {
  // A fill with text: keep the hue and deepen it until white text reaches 4.5:1, unless dark text already does.
  let on = readableOn(hex);
  let solid: Rgb = accent;
  if (contrastRatio(hex, on) < 4.5) {
    on = ON_DARK;
    for (let i = 0; i < 20 && contrastRatio(rgbToHex(solid), ON_DARK) < 4.5; i++) solid = mix(solid, BLACK, 0.05);
  }
  let text: Rgb = accent;
  for (let i = 0; i < 12 && contrastRatio(rgbToHex(text), TEXT_BACKDROP) < 4.5; i++) text = mix(text, WHITE, 0.15);
  return { solid: rgbToHex(solid), text: rgbToHex(text), on, selected: mix(PLATE, accent, 0.13) };
}

const DENSITY_SCALE: Record<ThemeDensity, number> = { compact: 0.75, comfortable: 1, spacious: 1.25 };
const rgba = (rgb: Rgb, alpha: number): string => `rgba(${rgb.map(Math.round).join(", ")}, ${alpha})`;

/**
 * CSS custom properties of a (normalized) theme. `hour` is the game hour for `light: "auto"` (the game client
 * resolves it before sending, so pages normally pass nothing).
 */
export function themeVars(theme: UiTheme, hour?: number): Record<`--il-${string}`, string> {
  const accent = hexToRgb(theme.accent);
  const family = ACCENT_PRESETS[theme.accent] ?? deriveAccent(accent, theme.accent);
  const day = resolveLight(theme.light, hour) === "day";
  const alpha = day ? tokens.alpha.day : tokens.alpha.night;
  const face = Math.min(1, theme.panelOpacity + (day ? 0.02 : 0));
  const a = (value: number): string => rgba(accent, value);
  const r = theme.radius;
  return {
    "--il-accent": theme.accent,
    "--il-accent-rgb": accent.join(", "),
    "--il-neon": theme.accent,
    "--il-neon-rgb": accent.join(", "),
    "--il-accent-solid": family.solid,
    "--il-accent-hover": family.solid,
    "--il-accent-pressed": family.solid,
    "--il-accent-text": family.text,
    "--il-on-accent": family.on,
    "--il-accent-line": a(0.95),
    "--il-selected": rgba(family.selected, 0.72),
    "--il-active-glow": `inset 0 0 5px ${a(0.28)}`,
    "--il-focus-ring": `0 0 0 2px rgba(4, 5, 9, 0.92), 0 0 0 3px ${theme.accent}, 0 0 4px 3px ${a(0.3)}`,
    "--il-new-edge": `inset 0 0 0 1px ${a(0.95)}, inset 0 0 6px ${a(0.3)}`,
    "--il-tagline-glow": `0 0 3px ${a(0.7)}`,
    "--il-surface-alpha": String(face),
    "--il-panel-bg": `rgba(12, 14, 20, ${face})`,
    "--il-plate": rgba(PLATE, alpha.plate),
    "--il-sunken": rgba(PLATE, alpha.sunken),
    "--il-slot-bg": rgba(PLATE, alpha.slot),
    "--il-radius-lg": `${r}px`,
    "--il-radius": `${r}px`,
    "--il-radius-sm": `${Math.round(r * 0.75)}px`,
    "--il-radius-xs": `${Math.round(r * 0.5)}px`,
    "--il-font-scale": String(theme.fontScale),
    "--il-density": String(DENSITY_SCALE[theme.density]),
  };
}
