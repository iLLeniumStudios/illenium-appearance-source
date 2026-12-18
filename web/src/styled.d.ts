import 'styled-components';
import type { Theme } from '@illenium-appearance/contract';

// Theme shape sent by `get_theme_configuration` (Config.Theme.themes in illenium-appearance/shared/theme.lua).
declare module 'styled-components' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- module augmentation needs an interface
  export interface DefaultTheme extends Theme {}
}
