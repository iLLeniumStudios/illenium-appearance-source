import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  UI_FEATURES,
  type DisplayPayload,
  type Locales,
  type StudioOpenPayload,
  type ThemeConfiguration,
  type UIReadyRequest,
} from '@illenium-appearance/contract';
import { ConfirmProvider, THEME_DEFAULTS, UiProvider, type UiStrings, type UiTheme } from '@illume';
import { version } from '../package.json';
import { onNuiMessage, post } from './nui';
import { resolveTheme } from './theme';
import { LocalesContext, resolveLocales } from './locales/i18n';
import en, { type AppLocales } from './locales/en';
import { useEditor } from './editor/useEditor';
import { Room } from './room/Room';
import { Interface } from './menus/Interface';
import { StudioPanel } from './studio/StudioPanel';

/** This UI's name in appearance_ui_ready (the folder in web/dist) */
export const VARIANT = 'default';

const LOCALE_ATTEMPTS = 4;

async function fetchLocales(): Promise<Locales | undefined> {
  for (let attempt = 1; attempt <= LOCALE_ATTEMPTS; attempt++) {
    try {
      const answer = await post('appearance_get_locales');
      if (answer && typeof answer === 'object') return answer;
    } catch (error) {
      console.error(`appearance_get_locales failed (attempt ${attempt}/${LOCALE_ATTEMPTS})`, error);
    }
    if (attempt < LOCALE_ATTEMPTS) await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
  }
  return undefined;
}

export type LoadState = 'loading' | 'ready' | 'failed';

export interface Visit {
  /** Changes with every appearance_display, so per-visit state starts over */
  id: number;
  display: DisplayPayload;
  load: LoadState;
}

export function App() {
  const [locales, setLocales] = useState<AppLocales>(en);
  const [theme, setTheme] = useState<UiTheme>(THEME_DEFAULTS);
  // Told while the page runs (appearance_scale): newer than the one in the theme configuration
  const [scale, setScale] = useState<number>();
  const [visit, setVisit] = useState<Visit>();
  // The capture studio's staff panel (studio_open / studio_hide); a new object on every open
  const [studio, setStudio] = useState<StudioOpenPayload>();
  const { editor, clothesOff, actions } = useEditor();
  // Id of the open visit (0: none), read by loads that finish after the menu closed or reopened
  const openVisit = useRef(0);
  const nextVisit = useRef(0);

  useEffect(
    () =>
      onNuiMessage(message => {
        if (message.type === 'appearance_display') {
          const id = ++nextVisit.current;
          openVisit.current = id;
          setVisit({ id, display: message.payload ?? {}, load: 'loading' });
        } else if (message.type === 'appearance_hide') {
          openVisit.current = 0;
          setVisit(undefined);
          actions.load(undefined);
        } else if (message.type === 'appearance_scale') {
          setScale(message.payload.scale);
        } else if (message.type === 'studio_open') {
          setStudio({ ...message.payload });
        } else if (message.type === 'studio_hide') {
          setStudio(undefined);
        }
      }),
    [actions],
  );

  // After the message listener above: Lua sends appearance_display only once the UI reported ready
  useEffect(() => {
    const ready: UIReadyRequest = { variant: VARIANT, version, features: [...UI_FEATURES] };
    post('appearance_ui_ready', ready).catch(error => console.error(error));
    // Bundled English shows until (or if never) the server's strings arrive: the menu never waits on them
    fetchLocales().then(server => server && setLocales(resolveLocales(server)));
    post('get_theme_configuration')
      .then(configuration => setTheme(resolveTheme(configuration as ThemeConfiguration)))
      .catch(error => console.error(error));
  }, []);

  const visitId = visit?.id;
  const asynchronous = visit?.display.asynchronous ?? false;

  const loadVisit = useCallback(async () => {
    if (visitId === undefined) return;
    // A newer appearance_display (or appearance_hide) wins over this visit's answers
    const setLoad = (load: LoadState) =>
      setVisit(current => (current?.id === visitId ? { ...current, load } : current));
    setLoad('loading');
    try {
      const settingsRequest = post('appearance_get_settings');
      if (asynchronous) await settingsRequest;
      const [{ appearanceSettings }, { config, appearanceData }] = await Promise.all([
        settingsRequest,
        post('appearance_get_data'),
      ]);
      if (openVisit.current !== visitId) return;
      actions.load({ config, settings: appearanceSettings, data: appearanceData, initial: appearanceData });
      setLoad('ready');
    } catch (error) {
      console.error(error);
      setLoad('failed');
    }
  }, [visitId, asynchronous, actions]);

  useEffect(() => {
    void loadVisit();
  }, [loadVisit]);

  // `light: "auto"` follows the game clock Lua reports at open (appearance_display.light); a fixed light stays
  const sceneLight = visit?.display.light;
  const appliedTheme = useMemo<UiTheme>(
    () => ({
      ...theme,
      light: theme.light === 'auto' && sceneLight ? sceneLight : theme.light,
      scale: scale ?? theme.scale,
    }),
    [theme, sceneLight, scale],
  );

  const kitStrings = useMemo<Partial<UiStrings>>(
    () => ({ cancel: locales.modal.decline, confirm: locales.modal.accept, close: locales.thumbnails.close }),
    [locales],
  );

  return (
    <UiProvider theme={appliedTheme} strings={kitStrings} className="ap-root">
      <LocalesContext.Provider value={locales}>
        {visit && (
          // The visit's own questions: one still open goes with the room when the game closes the editor
          <ConfirmProvider key={visit.id}>
            <Room
              visit={visit}
              editor={visit.load === 'ready' ? editor : undefined}
              clothesOff={clothesOff}
              actions={actions}
              onRetry={loadVisit}
            />
          </ConfirmProvider>
        )}
        <Interface editing={visit !== undefined} />
        {studio && <StudioPanel key={JSON.stringify(studio)} payload={studio} />}
      </LocalesContext.Provider>
    </UiProvider>
  );
}
