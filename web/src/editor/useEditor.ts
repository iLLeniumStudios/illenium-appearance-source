import { useCallback, useMemo, useRef, useState } from 'react';
import type {
  AppearanceSettings,
  AppearanceUpdate,
  ComponentSettings,
  CustomizationConfig,
  FaceCode,
  HairSettings,
  PedAppearance,
  PedFaceFeatures,
  PedHair,
  PedHeadBlend,
  PedHeadOverlays,
  PedHeadOverlayValue,
  PropSettings,
  Tattoo,
  TattooList,
} from '@illenium-appearance/contract';
import { post, send } from '../nui';
import {
  allowedTexture,
  FREEMODE_MALE,
  withSlot,
  withSlotSettings,
  type SlotRef,
  type SlotValue,
} from './appearance';
import { randomizeAppearance } from './randomize';
import { FADE_ZONE, previewOf, withFade, withoutTattoo, withoutTattoos, withTattoo } from './tattooList';

export interface EditorData {
  config: CustomizationConfig;
  settings: AppearanceSettings;
  /** The look on the ped now */
  data: PedAppearance;
  /** The look the visit started with (appearance_get_data): "Wearing", reverts and the 6.x cart compare with it */
  initial: PedAppearance;
}

/** Clothes the player took off for a look at the body (appearance_remove_clothes) */
export interface ClothesOff {
  head: boolean;
  body: boolean;
  bottom: boolean;
}

export const CLOTHES_ON: ClothesOff = { head: false, body: false, bottom: false };

export interface EditorActions {
  /** Starts (or ends, with undefined) a visit */
  load(value: EditorData | undefined): void;
  /** Lua changed the ped itself (model, outfit, random outfit, discarded draft): take its look and settings */
  applyUpdate(update: AppearanceUpdate): void;
  changeModel(model: string): Promise<void>;
  changeSlot(slot: SlotRef, value: SlotValue): Promise<void>;
  changeHeadBlend(change: Partial<PedHeadBlend>): void;
  changeFaceFeature(key: keyof PedFaceFeatures, value: number): void;
  changeHeadOverlay(key: keyof PedHeadOverlays, change: Partial<PedHeadOverlayValue>): void;
  changeEyeColor(eyeColor: number): void;
  changeHair(change: Partial<PedHair>): Promise<void>;
  /** undefined: "No fade" */
  changeFade(fade: Tattoo | undefined): Promise<void>;
  /** `false`: the server refused the purchase (Config.ChargePerTattoo and the player cannot pay) */
  applyTattoo(tattoo: Tattoo, opacity: number): Promise<boolean>;
  previewTattoo(tattoo: Tattoo, opacity: number): void;
  removeTattoo(tattoo: Tattoo): Promise<void> | undefined;
  removeAllTattoos(): Promise<void> | undefined;
  /** Random head within the settings: a starting point for new characters */
  randomize(): Promise<void>;
  importFace(face: FaceCode): Promise<void>;
  toggleClothes(key: keyof ClothesOff): void;
}

export interface Editor {
  /** undefined while no visit is loaded */
  editor: EditorData | undefined;
  clothesOff: ClothesOff;
  actions: EditorActions;
}

/**
 * The editor state and every change it can make. Changes are optimistic: the UI shows them at once and posts them; the
 * game answers with the settings of the new value (texture ranges, blacklists), which replace the old ones. A slot
 * changed again before the game answered keeps only the latest answer.
 */
export function useEditor(): Editor {
  const [editor, setEditorState] = useState<EditorData>();
  const [clothesOff, setClothesOff] = useState<ClothesOff>(CLOTHES_ON);
  // The state as of the last change (React state lags until the next render): every change reads and writes it
  const ref = useRef<EditorData | undefined>(undefined);
  const clothesRef = useRef<ClothesOff>(CLOTHES_ON);
  const latest = useRef(new Map<string, number>());

  const setEditor = useCallback((update: (current: EditorData) => EditorData) => {
    const current = ref.current;
    if (!current) return;
    const next = update(current);
    ref.current = next;
    setEditorState(next);
  }, []);

  const putClothes = useCallback((value: ClothesOff) => {
    clothesRef.current = value;
    setClothesOff(value);
  }, []);

  /** Starts a request for `key`; the returned check says whether it is still the newest one */
  const begin = useCallback((key: string) => {
    const token = (latest.current.get(key) ?? 0) + 1;
    latest.current.set(key, token);
    return () => latest.current.get(key) === token;
  }, []);

  const load = useCallback((value: EditorData | undefined) => {
    ref.current = value;
    latest.current.clear();
    setEditorState(value);
    putClothes(CLOTHES_ON);
  }, [putClothes]);

  const setData = useCallback(
    (update: (data: PedAppearance) => PedAppearance) => setEditor(current => ({ ...current, data: update(current.data) })),
    [setEditor],
  );

  /** Lua changed the ped itself (model, outfit, random outfit, discarded draft): take its look and settings */
  const applyUpdate = useCallback(
    (update: AppearanceUpdate) => {
      latest.current.clear();
      setEditor(current => ({ ...current, settings: update.appearanceSettings, data: update.appearanceData }));
      putClothes(CLOTHES_ON);
    },
    [setEditor, putClothes],
  );

  const changeModel = useCallback(
    async (model: string) => {
      applyUpdate(await post('appearance_change_model', model));
    },
    [applyUpdate],
  );

  const changeSlot = useCallback(
    async (slot: SlotRef, value: SlotValue) => {
      const isLatest = begin(`${slot.kind}:${slot.id}`);
      setData(data => withSlot(data, slot, value));

      if (slot.kind === 'prop') {
        const request = { prop_id: slot.id, ...value };
        let settings: PropSettings = await post('appearance_change_prop', request);
        if (!isLatest()) return;
        const texture = value.drawable < 0 ? value.texture : allowedTexture(value.texture, settings);
        if (texture !== value.texture) {
          settings = await post('appearance_change_prop', { ...request, texture });
          if (!isLatest()) return;
          setData(data => withSlot(data, slot, { ...value, texture }));
        }
        setEditor(current => ({ ...current, settings: withSlotSettings(current.settings, [], [settings]) }));
        return;
      }

      const request = { component_id: slot.id, ...value };
      const { linkedComponents = [], ...settings } = await post('appearance_change_component', request);
      if (!isLatest()) return;
      let componentSettings: ComponentSettings = settings;
      const texture = allowedTexture(value.texture, settings);
      if (texture !== value.texture) {
        // Same drawable: the game links nothing new
        componentSettings = await post('appearance_change_component', { ...request, texture });
        if (!isLatest()) return;
      }
      // Arms the game switched with a new top (feature autoArms) join the look and the settings
      setEditor(current => {
        let data = withSlot(current.data, slot, { ...value, texture });
        for (const linked of linkedComponents) {
          data = withSlot(
            data,
            { kind: 'component', id: linked.component.component_id },
            { drawable: linked.component.drawable, texture: linked.component.texture },
          );
        }
        const settingsUpdate = [...linkedComponents.map(linked => linked.settings), componentSettings];
        return { ...current, data, settings: withSlotSettings(current.settings, settingsUpdate) };
      });
    },
    [begin, setData, setEditor],
  );

  const changeHeadBlend = useCallback(
    (change: Partial<PedHeadBlend>) => {
      const current = ref.current;
      if (!current) return;
      const headBlend = { ...current.data.headBlend, ...change };
      setData(data => ({ ...data, headBlend }));
      send('appearance_change_head_blend', headBlend);
    },
    [setData],
  );

  const changeFaceFeature = useCallback(
    (key: keyof PedFaceFeatures, value: number) => {
      const current = ref.current;
      if (!current) return;
      const faceFeatures = { ...current.data.faceFeatures, [key]: value };
      setData(data => ({ ...data, faceFeatures }));
      send('appearance_change_face_feature', faceFeatures);
    },
    [setData],
  );

  const changeHeadOverlay = useCallback(
    (key: keyof PedHeadOverlays, change: Partial<PedHeadOverlayValue>) => {
      const current = ref.current;
      if (!current) return;
      const headOverlays = { ...current.data.headOverlays, [key]: { style: 0, opacity: 0, ...current.data.headOverlays[key], ...change } };
      setData(data => ({ ...data, headOverlays }));
      send('appearance_change_head_overlay', headOverlays);
    },
    [setData],
  );

  const changeEyeColor = useCallback(
    (eyeColor: number) => {
      setData(data => ({ ...data, eyeColor }));
      send('appearance_change_eye_color', eyeColor);
    },
    [setData],
  );

  /** Posts a hair change and corrects a texture the new style blacklists */
  const postHair = useCallback(
    async (hair: PedHair, isLatest: () => boolean): Promise<{ hair: PedHair; settings: HairSettings } | undefined> => {
      let settings = await post('appearance_change_hair', hair);
      if (!isLatest()) return undefined;
      const texture = allowedTexture(hair.texture, settings);
      if (texture === hair.texture) return { hair, settings };
      const corrected = { ...hair, texture };
      settings = await post('appearance_change_hair', corrected);
      return isLatest() ? { hair: corrected, settings } : undefined;
    },
    [],
  );

  const changeHair = useCallback(
    async (change: Partial<PedHair>) => {
      const current = ref.current;
      if (!current) return;
      const isLatest = begin('hair');
      const hair = { ...current.data.hair, ...change };
      setData(data => ({ ...data, hair }));
      const result = await postHair(hair, isLatest);
      if (result) setEditor(state => ({ ...state, data: { ...state.data, hair: result.hair }, settings: { ...state.settings, hair: result.settings } }));
    },
    [begin, postHair, setData, setEditor],
  );

  const changeFade = useCallback(
    async (fade: Tattoo | undefined) => {
      const current = ref.current;
      if (!current) return;
      const tattoos = withFade(current.data.tattoos, fade);
      setData(data => ({ ...data, tattoos }));
      await post('appearance_apply_tattoo', tattoos);
    },
    [setData],
  );

  /** `false`: the server refused the purchase (Config.ChargePerTattoo and the player cannot pay) */
  const applyTattoo = useCallback(
    async (tattoo: Tattoo, opacity: number): Promise<boolean> => {
      const current = ref.current;
      if (!current) return false;
      const tattoos = withTattoo(current.data.tattoos, tattoo, opacity);
      const applied = await post('appearance_apply_tattoo', { tattoo: previewOf(tattoo, opacity), updatedTattoos: tattoos });
      if (applied) setData(data => ({ ...data, tattoos }));
      return applied === true;
    },
    [setData],
  );

  const previewTattoo = useCallback((tattoo: Tattoo, opacity: number) => {
    const current = ref.current;
    if (current) send('appearance_preview_tattoo', { data: current.data.tattoos, tattoo: previewOf(tattoo, opacity) });
  }, []);

  const setTattoos = useCallback(
    async (tattoos: TattooList) => {
      setData(data => ({ ...data, tattoos }));
      await post('appearance_delete_tattoo', tattoos);
    },
    [setData],
  );

  const removeTattoo = useCallback(
    (tattoo: Tattoo) => {
      const current = ref.current;
      if (current) return setTattoos(withoutTattoo(current.data.tattoos, tattoo));
    },
    [setTattoos],
  );

  const removeAllTattoos = useCallback(() => {
    const current = ref.current;
    if (current) return setTattoos(withoutTattoos(current.data.tattoos));
  }, [setTattoos]);

  /** Random head within the settings: a starting point for new characters */
  const randomize = useCallback(async () => {
    const current = ref.current;
    if (!current) return;
    const random = randomizeAppearance(current.data, current.settings, current.data.model === FREEMODE_MALE);
    const isLatest = begin('hair');
    setData(data => ({ ...data, ...random }));
    send('appearance_change_head_blend', random.headBlend);
    send('appearance_change_face_feature', random.faceFeatures);
    send('appearance_change_head_overlay', random.headOverlays);
    send('appearance_change_eye_color', random.eyeColor);
    const result = await postHair(random.hair, isLatest);
    if (result) setEditor(state => ({ ...state, data: { ...state.data, hair: result.hair }, settings: { ...state.settings, hair: result.settings } }));
  }, [begin, postHair, setData, setEditor]);

  /** Through the normal change callbacks, so blacklists and the server's save validation apply */
  const importFace = useCallback(
    async (face: FaceCode) => {
      const current = ref.current;
      if (!current) return;
      send('appearance_change_head_blend', face.headBlend);
      send('appearance_change_face_feature', face.faceFeatures);
      setData(data => ({ ...data, headBlend: face.headBlend, faceFeatures: face.faceFeatures }));
      if (!current.config.headOverlays) return;
      send('appearance_change_head_overlay', face.headOverlays);
      send('appearance_change_eye_color', face.eyeColor);
      setData(data => ({ ...data, headOverlays: face.headOverlays, eyeColor: face.eyeColor }));
      const isLatest = begin('hair');
      const result = await postHair({ ...current.data.hair, ...face.hair }, isLatest);
      if (result) setEditor(state => ({ ...state, data: { ...state.data, hair: result.hair }, settings: { ...state.settings, hair: result.settings } }));
    },
    [begin, postHair, setData, setEditor],
  );

  const toggleClothes = useCallback(
    (key: keyof ClothesOff) => {
      const current = ref.current;
      if (!current) return;
      const off = clothesRef.current;
      if (off[key]) send('appearance_wear_clothes', { data: current.data, key });
      else send('appearance_remove_clothes', key);
      putClothes({ ...off, [key]: !off[key] });
    },
    [putClothes],
  );

  const actions = useMemo<EditorActions>(
    () => ({
      load,
      applyUpdate,
      changeModel,
      changeSlot,
      changeHeadBlend,
      changeFaceFeature,
      changeHeadOverlay,
      changeEyeColor,
      changeHair,
      changeFade,
      applyTattoo,
      previewTattoo,
      removeTattoo,
      removeAllTattoos,
      randomize,
      importFace,
      toggleClothes,
    }),
    [
      load,
      applyUpdate,
      changeModel,
      changeSlot,
      changeHeadBlend,
      changeFaceFeature,
      changeHeadOverlay,
      changeEyeColor,
      changeHair,
      changeFade,
      applyTattoo,
      previewTattoo,
      removeTattoo,
      removeAllTattoos,
      randomize,
      importFace,
      toggleClothes,
    ],
  );

  return { editor, clothesOff, actions };
}

export { FADE_ZONE };
