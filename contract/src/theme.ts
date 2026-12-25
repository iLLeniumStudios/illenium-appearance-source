// Theme shape sent by `get_theme_configuration` (Config.Theme in illenium-appearance/shared/theme.lua)
export interface Theme {
  id: string;
  borderRadius: string;
  fontColor: string;
  fontColorHover: string;
  fontColorSelected: string;
  fontFamily: string;
  primaryBackground: string;
  primaryBackgroundSelected: string;
  secondaryBackground: string;
  scaleOnHover: boolean;
  sectionFontWeight: string;
  smoothBackgroundTransition: boolean;
  /** Look of the 2.x UI (Illume); the 6.x keys above only style older UIs */
  illume?: IllumeTheme;
}

/**
 * Illume theme of the 2.x UI: every key is optional, a missing or invalid one keeps the default (violet neon, auto
 * light, 4px radius). Same meaning as the illenium framework's `ui.*` tunables.
 */
export interface IllumeTheme {
  /** Neon accent `#rrggbb`: the one hue of focus, selection, the key tab and new notifications */
  accent?: string;
  /** Plates for bright (`day`) or dark (`night`) scenes; `auto` follows `appearance_display.light` (night without it) */
  light?: "auto" | "day" | "night";
  /** Window corner radius in px (0-8); controls derive smaller radii */
  radius?: number;
  /** Size of the whole interface (0.6-1.3), on top of the size of the screen; `ThemeConfiguration.scale` wins over it */
  scale?: number;
  /** Multiplier of every font size (0.8-1.5) */
  fontScale?: number;
  density?: "compact" | "comfortable" | "spacious";
  /** Window face opacity at night (0.5-1) */
  panelOpacity?: number;
  /** Transitions and entrance animations; off keeps 120 ms fades */
  animations?: boolean;
}

export interface ThemeConfiguration {
  currentTheme: string;
  themes: Theme[];
  /**
   * Size of the interface for this player: their own or the server's on a server with illenium-framework, else the active
   * theme's `illume.scale`. Message `appearance_scale` tells a change; absent from older resources
   */
  scale?: number;
}
