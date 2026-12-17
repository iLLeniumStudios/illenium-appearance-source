import 'styled-components';

// Theme shape sent by `get_theme_configuration` (Config.Theme.themes in illenium-appearance/shared/theme.lua).
declare module 'styled-components' {
  export interface DefaultTheme {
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
}
