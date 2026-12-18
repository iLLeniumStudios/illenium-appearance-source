import { NuiStateProvider } from './hooks/nuiState';
import GlobalStyles from './styles/global';

import Appearance from './components/Appearance';
import { DefaultTheme, ThemeProvider } from 'styled-components';
import Nui from './Nui';
import { useCallback, useEffect, useState } from 'react';
import type { ThemeConfiguration, UIFeature, UIReadyRequest } from '@illenium-appearance/contract';
import { version } from '../package.json';

// Optional features this variant implements (see docs/nui-contract.md)
const SUPPORTED_FEATURES: UIFeature[] = [
  'orbitCamera',
  'randomize',
  'clothingGroups',
  'autoArms',
  'pedsInClothingShops',
  'clothingItems',
  'cameraLight',
  'cameraPoses',
  'cameraTurnPed',
  'thumbnails',
  'outfitsInEditor',
  'starterOutfits',
  'randomOutfit',
  'faceImportExport',
];

const defaultTheme: DefaultTheme = {
  id: 'default',
  borderRadius: '4px',
  fontColor: '255, 255, 255',
  fontColorHover: '255, 255, 255',
  fontColorSelected: '0, 0, 0',
  fontFamily: 'Inter',
  primaryBackground: '0, 0, 0',
  primaryBackgroundSelected: '255, 255, 255',
  secondaryBackground: '0, 0, 0',
  scaleOnHover: false,
  sectionFontWeight: 'normal',
  smoothBackgroundTransition: false,
};

const App: React.FC = () => {
  const [currentTheme, setCurrentTheme] = useState(defaultTheme);

  const loadTheme = useCallback(async () => {
    const themeData: ThemeConfiguration = await Nui.post('get_theme_configuration');
    setCurrentTheme(themeData.themes.find(theme => theme.id === themeData.currentTheme) ?? defaultTheme);
  }, []);

  useEffect(() => {
    loadTheme().catch(console.error);
  }, [loadTheme]);

  // Runs after the children's effects, so the message handlers are registered before Lua learns the UI is ready
  useEffect(() => {
    const ready: UIReadyRequest = { variant: 'default', version, features: SUPPORTED_FEATURES };
    Nui.post('appearance_ui_ready', ready).catch(console.error);
  }, []);

  return (
    <NuiStateProvider>
      <ThemeProvider theme={currentTheme}>
        <Appearance />
        <GlobalStyles />
      </ThemeProvider>
    </NuiStateProvider>
  );
};

export default App;
