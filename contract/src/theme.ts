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
}

export interface ThemeConfiguration {
  currentTheme: string;
  themes: Theme[];
}
