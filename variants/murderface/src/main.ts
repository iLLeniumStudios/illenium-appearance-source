import { mount } from 'svelte';
import type { UIFeature, UIReadyRequest } from '@illenium-appearance/contract';
import './app.css';
import App from './App.svelte';
import { store } from './lib/store.svelte';
import { onMessage, post, send } from './lib/nui';
import { applyTheme } from './lib/theme';
import { version } from '../package.json';

// Optional features this variant implements (docs/nui-contract.md "Features"); each is hidden when the payload marks it false
const SUPPORTED_FEATURES: UIFeature[] = [
  'orbitCamera',
  'randomize',
  'clothingGroups',
  'autoArms',
  'pedsInClothingShops',
  'clothingItems',
  'outfitsInEditor',
  'starterOutfits',
  'randomOutfit',
  'faceImportExport',
  'cameraLight',
  'cameraPoses',
  'cameraTurnPed',
  'thumbnails',
];

if (import.meta.env.DEV) {
  // Dev server outside the game: the shared mock answers NUI callbacks and opens the menu once the UI reports ready.
  // Imported dynamically so the mock and its captured data stay out of the production bundle.
  const { installMockNui } = await import('@illenium-appearance/contract/mock');
  installMockNui({ variant: 'murderface', autoDisplay: true });
  document.body.classList.add('dev-backdrop');
}

// The bundled English locales are in place until these land, so the menu never stays invisible while holding NUI focus
store.loadLocales();
post('get_theme_configuration')
  .then(applyTheme)
  .catch(error => console.error('[murderface] get_theme_configuration failed', error));

onMessage('appearance_display', payload => store.display(payload));
onMessage('appearance_hide', () => store.hide());

mount(App, { target: document.getElementById('app')! });

// After the message handlers exist, so Lua never sends appearance_display to a page that would drop it
const ready: UIReadyRequest = { variant: 'murderface', version, features: SUPPORTED_FEATURES };
send('appearance_ui_ready', ready);
