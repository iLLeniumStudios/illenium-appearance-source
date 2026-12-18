// Config.Theme (get_theme_configuration) mapped onto this variant's CSS variables (src/app.css :root holds the defaults)
import type { Theme, ThemeConfiguration } from '@illenium-appearance/contract';

const RGB = /^\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*$/;

/** Theme colours are "r, g, b" strings; anything else keeps the variant's default */
const rgb = (value: string | undefined): string | undefined => (value && RGB.test(value) ? value : undefined);

export function themeVariables(theme: Theme): Record<string, string | undefined> {
  return {
    // Selected state and highlights
    '--accent-rgb': rgb(theme.primaryBackgroundSelected),
    // Hover tint of buttons and cards
    '--hover-rgb': rgb(theme.primaryBackground),
    // Panel glass
    '--panel-rgb': rgb(theme.secondaryBackground),
    '--text-rgb': rgb(theme.fontColor),
    '--text-hover-rgb': rgb(theme.fontColorHover),
    '--font': theme.fontFamily ? `'${theme.fontFamily.replace(/'/g, '')}', 'Inter', 'Segoe UI', sans-serif` : undefined,
    '--radius-pill': theme.borderRadius || undefined,
    '--title-weight': theme.sectionFontWeight || undefined,
    '--hover-scale': theme.scaleOnHover ? '1.03' : '1',
    '--transition': theme.smoothBackgroundTransition ? '0.2s' : '0.08s',
  };
}

export function applyTheme(configuration: ThemeConfiguration | null | undefined): void {
  const theme = configuration?.themes?.find(item => item.id === configuration.currentTheme);
  if (!theme) return;

  const root = document.documentElement.style;
  for (const [name, value] of Object.entries(themeVariables(theme))) {
    if (value !== undefined) root.setProperty(name, value);
  }
}
