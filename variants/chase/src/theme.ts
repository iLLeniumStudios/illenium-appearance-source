import type { ThemeConfiguration } from "@illenium-appearance/contract";

/**
 * Maps the server's theme (Config.Theme, shared/theme.lua) onto the CSS variables of style.css. The stock "default"
 * theme is the default variant's black and white look, so with it (or no theme) this variant keeps its own palette.
 */
export function applyTheme({ currentTheme, themes }: ThemeConfiguration) {
  const theme = themes.find((candidate) => candidate.id === currentTheme);
  if (!theme || theme.id === "default") return;

  const variables: Record<string, string> = {
    "--accent": `rgb(${theme.primaryBackground})`,
    "--on-accent": `rgb(${theme.fontColorHover})`,
    "--selected": `rgb(${theme.primaryBackgroundSelected})`,
    "--on-selected": `rgb(${theme.fontColorSelected})`,
    "--text": `rgb(${theme.fontColor})`,
    "--panel": theme.secondaryBackground,
    // Pill-shaped themes (3vh and more) would turn the gallery cards into ovals
    "--radius": `min(${theme.borderRadius}, 0.45rem)`,
    "--font": `"${theme.fontFamily}", "Barlow Condensed", sans-serif`,
    "--section-weight": theme.sectionFontWeight,
    "--hover-scale": theme.scaleOnHover ? "1.03" : "1",
    "--transition": theme.smoothBackgroundTransition ? "220ms" : "110ms",
  };

  const { style } = document.documentElement;
  for (const [name, value] of Object.entries(variables)) style.setProperty(name, value);
}
