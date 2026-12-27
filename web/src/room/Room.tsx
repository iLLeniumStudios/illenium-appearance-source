import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CAMERA_POSES,
  clothingCart,
  type CameraKey,
  type CameraPose,
  type PedAppearance,
} from '@illenium-appearance/contract';
import { cx, ErrorState, KeyCap, LoadingState, useConfirm, useEscape, useToast } from '@illume';
import type { LoadState, Visit } from '../App';
import { changedSlots, slotValue } from '../editor/appearance';
import { ThumbnailStore, warmImages } from '../editor/thumbnails';
import type { ClothesOff, EditorActions, EditorData } from '../editor/useEditor';
import { useQuote } from '../editor/useQuote';
import { useLocales } from '../locales/i18n';
import type { AppLocales } from '../locales/en';
import { onNuiMessage, post, send } from '../nui';
import { buildSections, CLOTHING_SLOTS, type Section, type SectionGroup } from '../sections';
import { BodyRows } from './BodyRows';
import { CameraBar, type CameraFocus } from './CameraBar';
import { Closet, isKept } from './Closet';
import { featureCheck, isTypingTarget, RoomContext, useRoom, type KeyHandler, type RoomContextValue } from './context';
import { DraftNotice } from './DraftNotice';
import { ParentsPanel, RegionPanel } from './FacePanels';
import { useAction } from './hooks';
import { pressKey, usesArrows, usesEnter } from './keys';
import { Lineup } from './Lineup';
import { ModelPanel } from './ModelPanel';
import { Act, Quiet } from './parts';
import { buildRack } from './rack';
import { RackView } from './RackView';
import { TattooPanel } from './TattooPanel';
import { StaffTill, Till } from './Till';
import { useCameraOrbit } from './useCameraOrbit';
import { useStaff } from './useStaff';

const PRELOAD_RADIUS = 4;

interface RoomProps {
  visit: Visit;
  /** undefined until settings and data arrived */
  editor: EditorData | undefined;
  clothesOff: ClothesOff;
  actions: EditorActions;
  onRetry: () => void;
}

function menuTitle(locales: AppLocales, menu: string | undefined): string {
  const menus = locales.ui.menus as Record<string, string>;
  return (menu && menus[menu]) || menus.other;
}

/** The fitting room: the character in the game, the body list on the left, whatever the open part needs on the right */
export function Room({ visit, editor, clothesOff, actions, onRetry }: RoomProps) {
  const locales = useLocales();
  if (!editor) return <Waiting load={visit.load} title={menuTitle(locales, visit.display.menu)} onRetry={onRetry} />;
  return <OpenRoom visit={visit} editor={editor} clothesOff={clothesOff} actions={actions} />;
}

function Waiting({ load, title, onRetry }: { load: LoadState; title: string; onRetry: () => void }) {
  const locales = useLocales();
  const { ui } = locales;
  const failed = load === 'failed';
  // Never stuck holding NUI focus: Lua closes the editor and puts the last saved look back on the ped
  const leave = () => send('appearance_exit');
  useEscape(leave, failed, { base: true });
  return (
    <div className="rm">
      <aside className="rm-list">
        <header>
          <h2>{title}</h2>
        </header>
        <div className="rm-list__wait">
          {failed ? (
            <ErrorState title={ui.shell.loadFailed} message={locales.editor.loadFailed} />
          ) : (
            <LoadingState label={ui.shell.loading} rows={8} />
          )}
        </div>
        {failed && (
          <footer className="rm-till">
            <Act onClick={onRetry}>{ui.shell.retry}</Act>
            <div className="rm-till__quiet">
              <Quiet hotkey="Esc" onClick={leave}>
                {ui.shell.leave}
              </Quiet>
            </div>
          </footer>
        )}
      </aside>
    </div>
  );
}

const SLOTS = CLOTHING_SLOTS.map(definition => definition.slot);
const HEAD_PARTS = ['headBlend', 'faceFeatures', 'headOverlays', 'hair', 'eyeColor'] as const;
const differs = (a: unknown, b: unknown): boolean => JSON.stringify(a) !== JSON.stringify(b);

/** Whether anything but the model and the tattoos differs: what "Put all back" undoes */
const pieceChanged = (initial: PedAppearance, data: PedAppearance): boolean =>
  initial.model === data.model &&
  (changedSlots(initial, data, SLOTS).length > 0 || HEAD_PARTS.some(key => differs(initial[key], data[key])));

const anythingChanged = (initial: PedAppearance, data: PedAppearance): boolean =>
  initial.model !== data.model || pieceChanged(initial, data) || differs(initial.tattoos, data.tattoos);

/** Clothing rooms open on the jacket, the piece people come for */
const START = 'component:11';

const FOCUS_ORDER: readonly CameraFocus[] = ['face', 'upper', 'full', 'legs'];
const CAMERA_OF_FOCUS: Record<CameraFocus, Exclude<CameraKey, 'current'>> = {
  face: 'head',
  upper: 'body',
  full: 'default',
  legs: 'bottom',
};
const FOCUS_OF_CAMERA: Record<Section['camera'], CameraFocus> = {
  head: 'face',
  body: 'upper',
  default: 'full',
  bottom: 'legs',
};

interface OpenRoomProps {
  visit: Visit;
  editor: EditorData;
  clothesOff: ClothesOff;
  actions: EditorActions;
}

function OpenRoom({ visit, editor, clothesOff, actions }: OpenRoomProps) {
  const locales = useLocales();
  const { ui } = locales;
  const confirm = useConfirm();
  const toast = useToast();
  const { display } = visit;
  const has = useMemo(() => featureCheck(display), [display]);
  const api2 = display.api === 2;
  const { config, settings, data, initial } = editor;
  // Opened from an outfit menu: nothing but the outfits
  const only = display.menu === 'outfits' || display.menu === 'locker';

  const sections = useMemo(() => {
    const all = buildSections(editor, display.features, locales);
    return only ? all.filter(section => section.kind === 'outfits') : all;
  }, [editor, display.features, locales, only]);
  const [activeId, setActiveId] = useState<string>();
  const active: Section | undefined =
    sections.find(section => section.id === activeId) ??
    (sections[0]?.group === 'clothing' ? sections.find(section => section.id === START) : undefined) ??
    sections[0];
  const groups = [...new Set(sections.map(section => section.group))];
  const groupLabels: Record<SectionGroup, string> = {
    character: ui.shell.groups.character,
    barber: ui.menus.barber,
    clothing: ui.shell.groups.clothing,
    outfits: ui.shell.groups.outfits,
    tattoos: ui.shell.groups.tattoos,
  };

  // Camera: the part turns it to the body; the camera column overrides that until the next part
  const [focus, setFocus] = useState<CameraFocus>('full');
  const [side, setSide] = useState<'left' | 'right'>();
  const [pose, setPose] = useState<CameraPose | undefined>(display.camera?.pose);
  const [light, setLight] = useState<boolean | undefined>(display.camera?.light);
  const [view, setView] = useState(0);
  const viewMoved = useCallback(() => setView(count => count + 1), []);

  const turnTo = useCallback(
    (next: CameraFocus) => {
      setFocus(next);
      setSide(undefined);
      // Post also for the preset shown as active: a request made during a camera transition is applied when it ends
      send('appearance_set_camera', CAMERA_OF_FOCUS[next]);
      viewMoved();
    },
    [viewMoved],
  );
  const openSection = useCallback(
    (section: Section) => {
      setActiveId(section.id);
      turnTo(FOCUS_OF_CAMERA[section.camera]);
    },
    [turnTo],
  );
  const rotateSide = useCallback(
    (direction: 'left' | 'right') => {
      // The second press on the same side ends the side view
      if (side === direction) send('appearance_set_camera', 'current');
      else send('appearance_rotate_camera', direction);
      setSide(side === direction ? undefined : direction);
      viewMoved();
    },
    [side, viewMoved],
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
    if (!imageApi || only) return;
    post('appearance_get_thumbnail_preload', { radius: PRELOAD_RADIUS })
      .then(answer => warmImages(answer.urls ?? []))
      .catch(error => console.error(error));
  }, [imageApi, only, data.model]);
  // The body list shows a picture of every worn piece
  useEffect(() => {
    if (!thumbnails.enabled || only) return;
    for (const slot of SLOTS) {
      const { drawable } = slotValue(initial, slot);
      if (drawable >= 0) thumbnails.ensureRange(slot, drawable, drawable);
    }
  }, [thumbnails, only, initial]);

  const quote = useQuote(api2 && has('cart') && !only, data);

  // 6.x resources: the clothing items cart is computed by the contract helpers (no server quote)
  const items = has('clothingItems') ? settings.clothingItems : undefined;
  const legacyCart =
    !api2 && items && items.mode !== 'free' && (config.components || config.props)
      ? clothingCart(items, initial, data)
      : undefined;

  const keysRef = useRef<KeyHandler | undefined>(undefined);
  const staff = useStaff(actions.applyUpdate);
  const context = useMemo<RoomContextValue>(
    () => ({ editor, actions, clothesOff, display, has, thumbnails, quote, staff, keysRef }),
    [editor, actions, clothesOff, display, has, thumbnails, quote, staff],
  );

  const { busy, run } = useAction();
  // save() may run after an await: read the look at that moment
  const editorRef = useRef(editor);
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);
  const short = quote.quote?.short === true;
  const creating = display.menu === 'creation';
  const save = useCallback(
    () =>
      run('save', async () => {
        if (short) return;
        // A new character is made once; every other look can be changed again
        if (
          creating &&
          !(await confirm({ title: ui.shell.saveTitle, message: ui.shell.saveBody, confirmLabel: ui.shell.save }))
        )
          return;
        // A piece chosen with this very key press is in the look after the next render
        await new Promise(resolve => setTimeout(resolve, 0));
        await post('appearance_save', editorRef.current.data);
      }).catch(error => {
        console.error(error);
        toast.show({ kind: 'error', message: locales.editor.updateFailed });
      }),
    [run, short, creating, confirm, ui, toast, locales.editor.updateFailed],
  );

  const changed = anythingChanged(initial, data);
  const leave = useCallback(async () => {
    if (!config.enableExit) return;
    const ok =
      !changed ||
      only ||
      (await confirm({
        title: ui.shell.leaveTitle,
        message: ui.shell.leaveBody,
        confirmLabel: ui.shell.leaveConfirm,
        danger: true,
      }));
    if (ok) await post('appearance_exit');
  }, [config.enableExit, changed, only, confirm, ui]);

  const putAllBack = useCallback(() => {
    if (!pieceChanged(initial, data)) return;
    for (const slot of changedSlots(initial, data, SLOTS)) void actions.changeSlot(slot, slotValue(initial, slot));
    if (differs(initial.headBlend, data.headBlend)) actions.changeHeadBlend(initial.headBlend);
    for (const key of Object.keys(initial.faceFeatures) as (keyof PedAppearance['faceFeatures'])[]) {
      if (initial.faceFeatures[key] !== data.faceFeatures[key])
        actions.changeFaceFeature(key, initial.faceFeatures[key]);
    }
    for (const key of Object.keys(initial.headOverlays) as (keyof PedAppearance['headOverlays'])[]) {
      if (differs(initial.headOverlays[key], data.headOverlays[key]))
        actions.changeHeadOverlay(key, initial.headOverlays[key] ?? { opacity: 0 });
    }
    if (differs(initial.hair, data.hair)) void actions.changeHair(initial.hair);
    if (initial.eyeColor !== data.eyeColor) actions.changeEyeColor(initial.eyeColor);
  }, [initial, data, actions]);

  const turnStaff = (on: boolean) => {
    // What staff tried on goes back: only the choices stay
    if (!on) putAllBack();
    void run('staff', async () => {
      if (!(await staff.turn(on).catch(() => false))) toast.show({ kind: 'error', message: ui.staff.failed });
    });
  };

  // Chosen in the store's menu: straight into staff mode, once
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !display.staff || !has('staffMode')) return;
    started.current = true;
    turnStaff(true);
  });

  // Escape first ends what the open part is in the middle of (a typed number, naming an outfit)
  useEscape(
    () => {
      if (keysRef.current?.(new KeyboardEvent('keydown', { key: 'Escape' }))) return;
      if (staff.on) turnStaff(false);
      else void leave();
    },
    true,
    { base: true },
  );

  const accounts = quote.quote && quote.quote.total > 0 && has('paymentAccounts') ? quote.quote.accounts : [];
  const account = quote.quote?.account;
  const { setAccount, failed: quoteFailed, retry } = quote;
  const nextAccount = async () => {
    if (accounts.length < 2 || account === undefined) return;
    if (!(await setAccount(accounts[(accounts.indexOf(account) + 1) % accounts.length])))
      toast.show({ kind: 'error', message: ui.cart.paymentFailed });
  };

  // Single-key shortcuts; never while typing or while a dialog is open (it owns the keyboard)
  const onKey = (event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.key === 'Escape' ||
      isTypingTarget(event.target)
    )
      return;
    if (document.querySelector('.il-dialog-backdrop, .il-menu--context')) return;
    if (usesEnter(event) || usesArrows(event)) return;
    if (keysRef.current?.(event)) {
      event.preventDefault();
      return;
    }
    const step = (by: number) => {
      const index = sections.findIndex(section => section.id === active?.id);
      if (sections.length > 1) openSection(sections[(index + by + sections.length) % sections.length]);
    };
    const look = (by: number) =>
      turnTo(FOCUS_ORDER[Math.max(0, Math.min(FOCUS_ORDER.length - 1, FOCUS_ORDER.indexOf(focus) + by))]);
    const handlers: Record<string, () => void> = {
      q: () => step(-1),
      e: () => step(1),
      w: () => look(-1),
      s: () => look(1),
      '[': () => rotateSide('left'),
      ']': () => rotateSide('right'),
      a: () => send('rotate_left'),
      d: () => send('rotate_right'),
      t: () => send('appearance_turn_around'),
      c: () => void nextAccount(),
    };
    if (has('cameraPoses') && pose !== undefined) handlers.p = cyclePose;
    if (has('cameraLight') && light !== undefined) handlers.l = toggleLight;
    if (quoteFailed) handlers.r = retry;
    if (event.key === 'Backspace' && event.shiftKey) handlers.Backspace = putAllBack;
    if (!only && !event.repeat && !staff.on) handlers.Enter = () => void save();
    if (has('staffMode') && !event.repeat) handlers.k = () => turnStaff(!staff.on);
    const handler = handlers[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!handler) return;
    event.preventDefault();
    handler();
  };
  const onKeyRef = useRef(onKey);
  useEffect(() => {
    onKeyRef.current = onKey;
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyRef.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
  // Config.EditorController: Lua sends a controller's buttons as the keys that do the same
  useEffect(
    () =>
      onNuiMessage(message => message.type === 'appearance_key' && message.payload && pressKey(message.payload.key)),
    [],
  );

  const orbit = useCameraOrbit({ turnPed: has('cameraTurnPed') });
  const [rows, setRows] = useState<HTMLElement | null>(null);
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  const shown = sections.filter(section => section.group === active?.group);
  const outfits = active?.kind === 'outfits';

  return (
    <RoomContext.Provider value={context}>
      <div className="rm">
        <div className="rm-stage" onPointerUp={viewMoved} {...(has('orbitCamera') ? orbit : {})} />
        <Part
          key={`${active && partKey(active, items)}:${data.model}`}
          section={active}
          sections={sections}
          onOpen={openSection}
        />
        {outfits && (
          <Lineup
            key={`${data.model}:${staff.on}`}
            only={only}
            list={rows}
            foot={foot}
            view={view}
            onLeave={() => void leave()}
          />
        )}
        <aside className={cx('rm-list', only && 'is-outfits')} aria-label={ui.shell.sections}>
          <header>
            <h2>{menuTitle(locales, display.menu)}</h2>
            {(sections.length > 1 || display.menu === 'locker') && (
              <>
                <KeyCap>Q</KeyCap>
                <KeyCap>E</KeyCap>
              </>
            )}
          </header>
          {display.draft && has('drafts') && <DraftNotice savedAt={display.draft.savedAt} />}
          {groups.length > 1 && (
            <nav className="rm-tabs">
              {groups.map(group => (
                <button
                  key={group}
                  type="button"
                  className="rm-tab"
                  aria-current={group === active?.group || undefined}
                  onClick={() => {
                    const first = sections.find(section => section.group === group);
                    if (first) openSection(first);
                  }}
                >
                  {groupLabels[group]}
                </button>
              ))}
            </nav>
          )}
          <ul className="rm-scroll" ref={setRows}>
            {!outfits && <BodyRows sections={shown} active={active} onOpen={openSection} />}
          </ul>
          <div ref={setFoot}>
            {!only && staff.on && <StaffTill stock={staff.stock} onDone={() => turnStaff(false)} />}
            {!only && !staff.on && (
              <Till
                legacyCart={legacyCart}
                changed={pieceChanged(initial, data)}
                busy={busy === 'save'}
                onSave={() => void save()}
                onLeave={() => void leave()}
                onAccount={() => void nextAccount()}
                onPutAllBack={putAllBack}
                onStaff={has('staffMode') ? () => turnStaff(true) : undefined}
              />
            )}
          </div>
        </aside>
        <CameraBar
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
      </div>
    </RoomContext.Provider>
  );
}

type Items = EditorData['settings']['clothingItems'];

const inCloset = (section: Section, items: Items): boolean =>
  section.kind === 'slot' && items?.mode === 'wardrobe' && isKept(items, section.slot);

/** The wardrobe stays open from part to part; everything else starts over */
const partKey = (section: Section, items: Items): string => (inCloset(section, items) ? 'closet' : section.id);

interface PartProps {
  section: Section | undefined;
  sections: readonly Section[];
  onOpen: (section: Section) => void;
}

/** What the open part shows beside the character */
function Part({ section, sections, onOpen }: PartProps) {
  const locales = useLocales();
  const room = useRoom();
  if (!section) return null;
  switch (section.kind) {
    case 'model':
      return <ModelPanel title={section.label} />;
    case 'parents':
      return <ParentsPanel title={section.label} />;
    case 'region':
      return <RegionPanel title={section.label} region={section.region} />;
    case 'zone':
      return <TattooPanel title={section.label} zone={section.zone} />;
    case 'outfits':
      return null;
    default: {
      const items = room.has('clothingItems') ? room.editor.settings.clothingItems : undefined;
      if (section.kind === 'slot' && items && inCloset(section, items))
        return <Closet section={section} sections={sections} items={items} onOpen={onOpen} />;
      const rack = buildRack(section, room, locales);
      return rack && <RackView rack={rack} />;
    }
  }
}
