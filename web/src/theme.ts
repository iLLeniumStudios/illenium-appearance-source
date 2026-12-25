import type { ThemeConfiguration } from '@illenium-appearance/contract';
import { normalizeTheme, type UiTheme } from '@illume';

/**
 * Illume theme of the server: the `illume` table of the active `Config.Theme` entry (shared/theme.lua). Missing or
 * invalid keys keep the defaults (violet neon); the 6.x keys of the entry only style older UIs. `scale` is what the
 * resource worked out for this player (game/scale.lua).
 */
export function resolveTheme(configuration: ThemeConfiguration | null | undefined): UiTheme {
  const active = configuration?.themes?.find(theme => theme.id === configuration.currentTheme);
  return normalizeTheme({ ...active?.illume, scale: configuration?.scale ?? active?.illume?.scale });
}
