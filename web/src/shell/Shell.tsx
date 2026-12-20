import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CAMERA_POSES,
  clothingCart,
  isFeatureEnabled,
  type CameraKey,
  type CameraPose,
  type PedAppearance,
} from '@illenium-appearance/contract';
import { Button, ErrorState, KeyBar, KeyCap, LoadingState, useConfirm, useEscape, Window, formatMoney } from '@illume';
import type { LoadState, Visit } from '../App';
import { post, send } from '../nui';
import { fmt, useLocales } from '../locales/i18n';
import type { AppLocales } from '../locales/en';
import { buildSections, CLOTHING_SLOTS, type Section } from '../sections';
import { changedSlots } from '../editor/appearance';
import { ThumbnailStore, warmImages } from '../editor/thumbnails';
import { useQuote } from '../editor/useQuote';
import type { ClothesOff, EditorActions, EditorData } from '../editor/useEditor';
import { featureCheck, isTypingTarget, ShellContext, type PaneKeyHandler, type ShellContextValue } from './context';
import { useCameraOrbit } from './useCameraOrbit';
import { Rail } from './Rail';
import { Dock, type CameraFocus } from './Dock';
import { DraftBanner } from './DraftBanner';
import { Checkout } from './Checkout';
import { Pane } from '../panes/Pane';

/** Editors opened at a store or wardrobe zone with the interaction key: their window tab names it */
const SHOP_MENUS: Record<string, true> = { clothing: true, barber: true, tattoo: true, surgeon: true, wardrobe: true };
const PRELOAD_RADIUS = 4;

interface ShellProps {
  visit: Visit;
  /** undefined until settings and data arrived */
  editor: EditorData | undefined;
  clothesOff: ClothesOff;
  actions: EditorActions;
  onRetry: () => void;
}

export function menuTitle(locales: AppLocales, menu: string | undefined): string {
  const menus = locales.ui.menus as Record<string, string>;
  return (menu && menus[menu]) || menus.other;
}

/** The editor around the ped: section panel on the left, checkout on the right, camera dock below */
export function Shell({ visit, editor, clothesOff, actions, onRetry }: ShellProps) {
  const locales = useLocales();
  if (!editor) return <LoadingShell load={visit.load} menu={visit.display.menu} onRetry={onRetry} locales={locales} />;
  return <EditorShell visit={visit} editor={editor} clothesOff={clothesOff} actions={actions} />;
}

function LoadingShell({ load, menu, onRetry, locales }: { load: LoadState; menu?: string; onRetry: () => void; locales: AppLocales }) {
  const failed = load === 'failed';
  // Never stuck holding NUI focus: Lua closes the editor and puts the last saved look back on the ped
  const leave = () => send('appearance_exit');
  useEscape(leave, failed, { base: true });
  return (
    <div className="ap-shell">
      <Window
        title={menuTitle(locales, menu)}
        placement="left"
        width={680}
        maxHeight="none"
        trapFocus={false}
        className="ap-left ap-left--status"
        footer={
          failed ? (
            <>
              <span className="ap-hint">{locales.ui.shell.leaveBody}</span>
              <span className="ap-grow" />
              <Button variant="ghost" onClick={leave} iconEnd={<KeyCap>Esc</KeyCap>}>
                {locales.ui.shell.leave}
              </Button>
              <Button variant="primary" onClick={onRetry}>
                {locales.ui.shell.retry}
              </Button>
            </>
          ) : undefined
        }
      >
        <div className="ap-loading">
          {failed ? (
            <ErrorState title={locales.ui.shell.loadFailed} message={locales.editor.loadFailed} />
          ) : (
            <LoadingState label={locales.ui.shell.loading} rows={6} />
          )}
        </div>
      </Window>
    </div>
  );
}

/** Number of things changed since the visit started: clothing slots plus each changed part of the head */
function countChanges(initial: PedAppearance, data: PedAppearance): number {
  if (initial.model !== data.model) return 1;
  const slots = changedSlots(initial, data, CLOTHING_SLOTS.map(definition => definition.slot)).length;
  const parts = (['headBlend', 'faceFeatures', 'headOverlays', 'hair', 'eyeColor', 'tattoos'] as const).filter(
    key => JSON.stringify(initial[key]) !== JSON.stringify(data[key]),
  ).length;
  return slots + parts;
}

const CAMERA_OF_FOCUS: Record<CameraFocus, Exclude<CameraKey, 'current'>> = { face: 'head', upper: 'body', full: 'default', legs: 'bottom' };
const FOCUS_OF_CAMERA: Record<string, CameraFocus> = { head: 'face', body: 'upper', default: 'full', bottom: 'legs' };

interface EditorShellProps {
  visit: Visit;
  editor: EditorData;
  clothesOff: ClothesOff;
  actions: EditorActions;
}

function EditorShell({ visit, editor, clothesOff, actions }: EditorShellProps) {
  const locales = useLocales();
  const { ui } = locales;
  const confirm = useConfirm();
  const { display } = visit;
  const has = useMemo(() => featureCheck(display), [display]);
  const api2 = display.api === 2;
  const { config, settings, data, initial } = editor;

  const sections = useMemo(() => buildSections(editor, display.features, locales), [editor, display.features, locales]);
  const [activeId, setActiveId] = useState<string>();
  const active: Section | undefined = sections.find(section => section.id === activeId) ?? sections[0];

  // Camera: the section turns to its body part; the dock overrides it until the next section
  const [focus, setFocus] = useState<CameraFocus>('full');
  const [side, setSide] = useState<'left' | 'right'>();
  const [pose, setPose] = useState<CameraPose | undefined>(display.camera?.pose);
  const [light, setLight] = useState<boolean | undefined>(display.camera?.light);

  const turnTo = useCallback((next: CameraFocus) => {
    setFocus(next);
    setSide(undefined);
    // Post also for the preset shown as active: a request made during a camera transition is applied when it ends
    send('appearance_set_camera', CAMERA_OF_FOCUS[next]);
  }, []);

  const openSection = useCallback(
    (section: Section) => {
      setActiveId(section.id);
      const next = FOCUS_OF_CAMERA[section.camera];
      if (next) turnTo(next);
    },
    [turnTo],
  );

  const rotateSide = useCallback(
    (direction: 'left' | 'right') => {
      // The second press on the same side ends the side view
      if (side === direction) send('appearance_set_camera', 'current');
      else send('appearance_rotate_camera', direction);
      setSide(side === direction ? undefined : direction);
    },
    [side],
  );

  const cyclePose = useCallback(() => {
    const next = CAMERA_POSES[(CAMERA_POSES.indexOf(pose ?? 'none') + 1) % CAMERA_POSES.length];
    send('appearance_set_pose', { pose: next });
    setPose(next);
  }, [pose]);

  const toggleLight = useCallback(() => {
    send('appearance_set_light', { enabled: !light });
    setLight(!light);
  }, [light]);

  // Images: NUI API 2 pages, else the 6.x templates; prices: NUI API 2 pages in stores (feature cart). One store per ped
  // model (images and prices belong to the model)
  const imageApi = has('thumbnailApi');
  const pages = imageApi || (api2 && has('cart'));
  const templates = has('thumbnails') ? settings.thumbnails : undefined;
  const named = api2 && has('clothingNames');
  const { component: componentTemplate, prop: propTemplate, perTexture } = templates ?? {};
  const thumbnails = useMemo(
    () =>
      new ThumbnailStore(
        {
          page: pages ? request => post('appearance_get_thumbnails', request) : undefined,
          pageImages: imageApi,
          one: imageApi ? request => post('appearance_get_thumbnail', request) : undefined,
          names: named ? request => post('appearance_get_clothing_names', request) : undefined,
          templates:
            !imageApi && componentTemplate !== undefined && propTemplate !== undefined
              ? { component: componentTemplate, prop: propTemplate, perTexture: !!perTexture }
              : undefined,
        },
        data.model,
      ),
    [pages, imageApi, named, componentTemplate, propTemplate, perTexture, data.model],
  );

  useEffect(() => {
    if (!has('thumbnailApi')) return;
    post('appearance_get_thumbnail_preload', { radius: PRELOAD_RADIUS })
      .then(answer => warmImages(answer.urls ?? []))
      .catch(error => console.error(error));
  }, [has, data.model]);

  const quote = useQuote(api2 && has('cart'), data);

  // 6.x resources: the clothing items cart is computed by the contract helpers (no server quote)
  const legacyCart =
    !api2 && has('clothingItems') && settings.clothingItems && settings.clothingItems.mode !== 'free' && (config.components || config.props)
      ? clothingCart(settings.clothingItems, initial, data)
      : undefined;

  const paneKeysRef = useRef<PaneKeyHandler | undefined>(undefined);
  const context = useMemo<ShellContextValue>(
    () => ({ editor, actions, clothesOff, display, has, thumbnails, quote, paneKeysRef }),
    [editor, actions, clothesOff, display, has, thumbnails, quote],
  );

  const changes = countChanges(initial, data);
  const total = quote.quote?.total ?? legacyCart?.total;
  const zones = sections.some(section => section.kind === 'zone');
  const showCheckout = !!quote.quote || !!legacyCart || (zones && (active?.kind === 'zone' || display.menu === 'tattoo'));
  const payInCheckout = !!quote.quote || !!legacyCart;

  // save() runs after an await: read the look at that moment
  const editorRef = useRef(editor);
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const save = useCallback(async () => {
    const amount = total !== undefined && total > 0 ? formatMoney(total) : undefined;
    const account = quote.quote ? (ui.cart.accounts[quote.quote.account] ?? quote.quote.account) : undefined;
    const ok = await confirm({
      title: amount ? fmt(ui.cart.confirmTitle, amount) : ui.shell.saveTitle,
      message: amount && account ? fmt(ui.cart.confirmBody, amount, account) : ui.shell.saveBody,
      confirmLabel: amount ? fmt(ui.cart.pay, amount) : ui.shell.save,
      cancelLabel: locales.modal.decline,
    });
    if (ok) await post('appearance_save', editorRef.current.data);
  }, [confirm, total, quote.quote, ui, locales.modal.decline]);

  const leave = useCallback(async () => {
    if (!config.enableExit) return;
    const ok = await confirm({
      title: ui.shell.leaveTitle,
      message: ui.shell.leaveBody,
      confirmLabel: ui.shell.leaveConfirm,
      cancelLabel: locales.modal.decline,
      danger: true,
    });
    if (ok) await post('appearance_exit');
  }, [config.enableExit, confirm, ui, locales.modal.decline]);

  useEscape(() => void leave(), true, { base: true });

  // Single-key shortcuts; never while typing or while a dialog is open (it owns the keyboard)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      if (document.querySelector('.il-dialog-backdrop, .il-menu--context')) return;
      if (paneKeysRef.current?.(event)) {
        event.preventDefault();
        return;
      }
      const index = sections.findIndex(section => section.id === active?.id);
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const handlers: Record<string, () => void> = {
        q: () => sections.length > 0 && openSection(sections[(index - 1 + sections.length) % sections.length]),
        e: () => sections.length > 0 && openSection(sections[(index + 1) % sections.length]),
        '1': () => turnTo('face'),
        '2': () => turnTo('upper'),
        '3': () => turnTo('full'),
        '4': () => turnTo('legs'),
        '[': () => rotateSide('left'),
        ']': () => rotateSide('right'),
        a: () => send('rotate_left'),
        d: () => send('rotate_right'),
        t: () => send('appearance_turn_around'),
        b: () => document.querySelector<HTMLElement>('.ap-right button:not(:disabled), .ap-right [tabindex="0"]')?.focus(),
      };
      if (has('cameraPoses') && pose !== undefined) handlers.p = cyclePose;
      if (has('cameraLight') && light !== undefined) handlers.l = toggleLight;
      // Enter saves unless the focused control uses Enter itself
      const target = event.target as HTMLElement | null;
      if (event.key === 'Enter' && !target?.closest('button, a, input, select, textarea, [role="tab"], [role="spinbutton"], [role="radio"], [role="switch"]'))
        handlers.Enter = () => void save();
      const handler = handlers[key];
      if (!handler) return;
      event.preventDefault();
      handler();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sections, active, openSection, turnTo, rotateSide, cyclePose, toggleLight, has, pose, light, save]);

  const orbit = useCameraOrbit({ turnPed: has('cameraTurnPed') });
  const shopHotkey = display.menu && SHOP_MENUS[display.menu] ? 'E' : undefined;

  const footer: ReactNode = (
    <>
      <KeyBar className="ap-footer-keys" items={[{ keys: ['Q', 'E'], label: ui.shell.keys.section }]} />
      <span className="ap-grow" />
      {config.enableExit && (
        <Button variant="ghost" onClick={() => void leave()} iconEnd={<KeyCap>Esc</KeyCap>}>
          {ui.shell.leave}
        </Button>
      )}
      {!payInCheckout && (
        <Button variant="primary" onClick={() => void save()} iconEnd={<KeyCap>Enter</KeyCap>}>
          {ui.shell.save}
        </Button>
      )}
    </>
  );

  return (
    <ShellContext.Provider value={context}>
      <div className="ap-shell">
        <div className="ap-stage" {...(isFeatureEnabled(display.features, 'orbitCamera') ? orbit : {})} />
        <Window
          title={menuTitle(locales, display.menu)}
          subtitle={changes === 0 ? ui.shell.nothingChanged : changes === 1 ? ui.shell.oneChange : fmt(ui.shell.changes, changes)}
          hotkey={shopHotkey}
          placement="left"
          width={680}
          maxHeight="none"
          trapFocus={false}
          className="ap-left"
          footer={footer}
        >
          {display.draft && has('drafts') && <DraftBanner savedAt={display.draft.savedAt} />}
          <div className="ap-left__body">
            <Rail sections={sections} active={active} onOpen={openSection} />
            {/* A new model brings new ranges and images: the pane starts over */}
            {active && <Pane key={`${active.id}:${data.model}`} section={active} />}
          </div>
        </Window>
        {showCheckout && <Checkout legacyCart={legacyCart} onSave={() => void save()} showApplied={zones} />}
        <Dock
          focus={side ? undefined : focus}
          side={side}
          pose={has('cameraPoses') ? pose : undefined}
          light={has('cameraLight') ? light : undefined}
          clothesOff={clothesOff}
          onFocus={turnTo}
          onSide={rotateSide}
          onPose={cyclePose}
          onLight={toggleLight}
          onTurn={() => send('appearance_turn_around')}
          onClothes={actions.toggleClothes}
        />
        <KeyBar
          className="ap-hints"
          items={[
            { keys: has('cameraTurnPed') ? ['A', 'D', 'RMB'] : ['A', 'D'], label: ui.shell.keys.turn },
            ...(has('orbitCamera') ? [{ keys: ['Drag'], label: ui.shell.keys.orbit }, { keys: ['Wheel'], label: ui.shell.keys.zoom }] : []),
          ]}
        />
      </div>
    </ShellContext.Provider>
  );
}
