// Menu state and every appearance change, following the default variant's handlers (web/src/components/Appearance/index.tsx)
import {
  isFeatureEnabled,
  type AppearanceSettings,
  type AppearanceUpdate,
  type CameraKey,
  type CameraPose,
  type ChangeComponentResult,
  type ClothesKey,
  type ComponentSettings,
  type CustomizationConfig,
  type DisplayPayload,
  type FaceCode,
  type Locales,
  type PedAppearance,
  type PedFaceFeatures,
  type PedHair,
  type PedHeadBlend,
  type PedHeadOverlays,
  type PedHeadOverlayValue,
  type PropSettings,
  type Tattoo,
  type TattooList,
  type UIFeature,
  type UIFeatureFlags,
} from '@illenium-appearance/contract';
import FALLBACK_LOCALES from '@reference/shared/locales/en';
import { randomizeAppearance } from '@reference/components/Appearance/randomize';
import { FADE_ZONE, previewOf, withFade, withoutTattoo, withoutTattoos, withTattoo } from '@reference/components/Appearance/tattooList';
import { allowedTexture } from './blacklist';
import { post, send } from './nui';

const FREEMODE_MALE = 'mp_m_freemode_01';
const FREEMODE_FEMALE = 'mp_f_freemode_01';
const LOCALES_MAX_ATTEMPTS = 4;
// Orbit deltas are accumulated and sent at most this often (~30 Hz); the game eases the camera between updates
const ORBIT_FLUSH_MS = 33;

type Plain = Record<string, unknown>;

interface OrbitAccumulator {
  yaw: number;
  pitch: number;
  pedYaw: number;
  height: number;
  zoom: number;
}

/** Fetched locales over the bundled English ones, so a resource missing newer keys never leaves a label undefined */
function mergeLocales(base: Plain, override: unknown): Plain {
  if (!override || typeof override !== 'object' || Array.isArray(override)) return base;
  const merged: Plain = { ...base };
  for (const [key, value] of Object.entries(override as Plain)) {
    const fallback = base[key];
    merged[key] =
      fallback && typeof fallback === 'object' && !Array.isArray(fallback) ? mergeLocales(fallback as Plain, value) : (value ?? fallback);
  }
  return merged;
}

async function fetchLocales(): Promise<Locales> {
  for (let attempt = 1; attempt <= LOCALES_MAX_ATTEMPTS; attempt++) {
    try {
      const result = await post('appearance_get_locales');
      if (result) return mergeLocales(FALLBACK_LOCALES as unknown as Plain, result) as unknown as Locales;
    } catch (error) {
      console.error(`[murderface] appearance_get_locales failed (attempt ${attempt}/${LOCALES_MAX_ATTEMPTS})`, error);
    }
    if (attempt < LOCALES_MAX_ATTEMPTS) await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
  }
  console.error('[murderface] Falling back to English locales');
  return FALLBACK_LOCALES;
}

const splitLinked = ({ linkedComponents = [], ...settings }: ChangeComponentResult) => ({ settings: settings as ComponentSettings, linkedComponents });

export class AppearanceStore {
  visible = $state(false);
  locales = $state<Locales>(FALLBACK_LOCALES);
  features = $state<UIFeatureFlags>();
  config = $state<CustomizationConfig>();
  settings = $state<AppearanceSettings>();
  /** Current appearance, as edited */
  data = $state<PedAppearance>();
  /** The look the menu opened with: what the clothing items cart compares against (another model prices every piece) */
  cartBase = $state<PedAppearance>();
  loadFailed = $state(false);
  camera = $state<CameraKey>('default');
  stripped = $state<Record<ClothesKey, boolean>>({ head: false, body: false, bottom: false });
  /** Short notice shown over the panel (e.g. a declined tattoo) */
  notice = $state<string>();

  /** Increments per visit: answers to a previous visit's requests are dropped */
  #visit = 0;
  #modelQueue: string | undefined;
  #modelApplying = false;
  /** Camera extras (features cameraLight / cameraPoses), as Lua started them for this visit */
  light = $state(true);
  pose = $state<CameraPose>('none');

  #orbit: OrbitAccumulator = { yaw: 0, pitch: 0, pedYaw: 0, height: 0, zoom: 0 };
  #orbitTimer: number | undefined;
  #noticeTimer: number | undefined;

  ready = $derived(!!(this.visible && this.config && this.settings && this.data));
  isFreemode = $derived(this.data?.model === FREEMODE_MALE || this.data?.model === FREEMODE_FEMALE);
  isMale = $derived(this.data?.model === FREEMODE_MALE);

  feature(name: UIFeature): boolean {
    return isFeatureEnabled(this.features, name);
  }

  async loadLocales(): Promise<void> {
    this.locales = await fetchLocales();
  }

  // ---- visit lifecycle ----

  display(payload: DisplayPayload): void {
    const visit = ++this.#visit;
    this.features = payload.features;
    this.light = payload.camera?.light ?? true;
    this.pose = payload.camera?.pose ?? 'none';
    this.visible = true;
    this.loadFailed = false;
    this.config = undefined;
    this.data = undefined;
    this.cartBase = undefined;
    this.camera = 'default';
    this.stripped = { head: false, body: false, bottom: false };

    const loadSettings = async () => {
      const result = await post('appearance_get_settings');
      if (visit === this.#visit) this.settings = result.appearanceSettings;
    };
    const loadData = async () => {
      const result = await post('appearance_get_data');
      if (visit !== this.#visit) return;
      this.config = result.config;
      this.cartBase = structuredClone(result.appearanceData);
      this.data = result.appearanceData;
    };

    const load = payload.asynchronous ? loadSettings().then(loadData) : Promise.all([loadSettings(), loadData()]);
    load.catch(error => {
      console.error('[murderface] Failed to load the appearance', error);
      if (visit === this.#visit) this.loadFailed = true;
    });
  }

  hide(): void {
    this.#visit++;
    this.visible = false;
    this.config = undefined;
    this.data = undefined;
    this.cartBase = undefined;
    this.notice = undefined;
  }

  showNotice(text: string): void {
    this.notice = text;
    window.clearTimeout(this.#noticeTimer);
    this.#noticeTimer = window.setTimeout(() => (this.notice = undefined), 3500);
  }

  save(): void {
    if (this.data) send('appearance_save', $state.snapshot(this.data) as PedAppearance);
  }

  exit(): void {
    send('appearance_exit');
  }

  // ---- camera ----

  setCamera(key: CameraKey): void {
    this.camera = key;
    send('appearance_set_camera', key);
  }

  turnAround(): void {
    send('appearance_turn_around');
  }

  rotatePed(direction: 'left' | 'right'): void {
    send(direction === 'left' ? 'rotate_left' : 'rotate_right');
  }

  /**
   * Feature orbitCamera: relative yaw / pitch (degrees), height (metres) and zoom (wheel steps), throttled.
   * `pedYaw` turns the ped itself (feature cameraTurnPed only).
   */
  orbit(delta: Partial<OrbitAccumulator>): void {
    for (const key of Object.keys(delta) as (keyof OrbitAccumulator)[]) this.#orbit[key] += delta[key] ?? 0;
    if (this.#orbitTimer !== undefined) return;
    this.#orbitTimer = window.setTimeout(() => {
      this.#orbitTimer = undefined;
      const { pedYaw, ...rest } = this.#orbit;
      this.#orbit = { yaw: 0, pitch: 0, pedYaw: 0, height: 0, zoom: 0 };
      send('appearance_orbit_camera', pedYaw !== 0 ? { ...rest, pedYaw } : rest);
    }, ORBIT_FLUSH_MS);
  }

  /** Feature cameraLight */
  setLight(enabled: boolean): void {
    this.light = enabled;
    send('appearance_set_light', { enabled });
  }

  /** Feature cameraPoses */
  setPose(pose: CameraPose): void {
    this.pose = pose;
    send('appearance_set_pose', { pose });
  }

  toggleClothes(key: ClothesKey): void {
    if (!this.data) return;
    const wasStripped = this.stripped[key];
    this.stripped[key] = !wasStripped;
    if (wasStripped) send('appearance_wear_clothes', { data: $state.snapshot(this.data) as PedAppearance, key });
    else send('appearance_remove_clothes', key);
  }

  /** Answers that replace the whole ped (outfits, random outfit): every range may have changed, every piece is worn again */
  applyUpdate(update: AppearanceUpdate): void {
    this.settings = update.appearanceSettings;
    this.data = update.appearanceData;
    this.stripped = { head: false, body: false, bottom: false };
  }

  /** Features outfitsInEditor / starterOutfits; false when Lua refused the outfit */
  async applyOutfit(id: string): Promise<boolean> {
    const visit = this.#visit;
    const update = await post('appearance_apply_outfit', { id });
    if (visit !== this.#visit) return false;
    if (!update) {
      this.showNotice(this.locales.outfits.errors.apply);
      return false;
    }
    this.applyUpdate(update);
    return true;
  }

  /** Feature randomOutfit */
  async randomOutfit(): Promise<void> {
    const visit = this.#visit;
    const update = await post('appearance_random_outfit');
    if (visit === this.#visit) this.applyUpdate(update);
  }

  /**
   * Feature faceImportExport: a parsed face code applied through the change callbacks (blacklists and the save validation
   * still apply). Head overlays, hair and eyes only when this menu edits them.
   */
  async importFace(face: FaceCode): Promise<void> {
    if (!this.data || !this.config) return;
    this.data.headBlend = { ...face.headBlend };
    this.data.faceFeatures = { ...face.faceFeatures };
    send('appearance_change_head_blend', face.headBlend);
    send('appearance_change_face_feature', face.faceFeatures);
    if (!this.config.headOverlays) return;

    this.data.headOverlays = { ...face.headOverlays };
    send('appearance_change_head_overlay', face.headOverlays);
    this.changeEyeColor(face.eyeColor);
    this.data.hair = { ...this.data.hair, ...face.hair };
    // The texture range belongs to the style: changeHair corrects a blacklisted texture from the returned settings
    await this.changeHair('texture', face.hair.texture);
  }

  // ---- ped ----

  /** Model changes swap the player ped: they run one at a time, and only the latest request queued meanwhile is applied */
  async changeModel(model: string): Promise<void> {
    if (this.#modelApplying) {
      this.#modelQueue = model;
      return;
    }
    this.#modelApplying = true;
    const visit = this.#visit;
    try {
      for (let next: string | undefined = model; next !== undefined; ) {
        const result = await post('appearance_change_model', next);
        if (visit !== this.#visit) return;
        this.settings = result.appearanceSettings;
        this.data = result.appearanceData;
        next = this.#modelQueue !== next ? this.#modelQueue : undefined;
        this.#modelQueue = undefined;
      }
    } finally {
      this.#modelApplying = false;
      this.#modelQueue = undefined;
    }
  }

  // ---- head ----

  changeHeadBlend(key: keyof PedHeadBlend, value: number): void {
    if (!this.data) return;
    this.data.headBlend[key] = value;
    send('appearance_change_head_blend', $state.snapshot(this.data.headBlend));
  }

  changeFaceFeature(key: keyof PedFaceFeatures, value: number): void {
    if (!this.data) return;
    this.data.faceFeatures[key] = value;
    send('appearance_change_face_feature', $state.snapshot(this.data.faceFeatures));
  }

  changeHeadOverlay(key: keyof PedHeadOverlays, option: keyof PedHeadOverlayValue, value: number): void {
    if (!this.data) return;
    this.data.headOverlays[key] = { ...this.data.headOverlays[key], [option]: value };
    send('appearance_change_head_overlay', $state.snapshot(this.data.headOverlays));
  }

  changeEyeColor(value: number): void {
    if (!this.data) return;
    this.data.eyeColor = value;
    send('appearance_change_eye_color', value);
  }

  async changeHair(key: keyof PedHair, value: number): Promise<void> {
    if (!this.data || !this.settings) return;
    const visit = this.#visit;
    const hair = { ...$state.snapshot(this.data.hair), [key]: value };
    this.data.hair = hair;

    let hairSettings = await post('appearance_change_hair', hair);
    // The texture range belongs to the style: a face code from another server may name a texture this style lacks
    const texture = allowedTexture(hair.texture > hairSettings.texture.max ? 0 : hair.texture, hairSettings);
    if (texture !== hair.texture) {
      const allowed = { ...hair, texture };
      if (visit === this.#visit && this.data) this.data.hair = allowed;
      hairSettings = await post('appearance_change_hair', allowed);
    }
    if (visit === this.#visit && this.settings) this.settings.hair = hairSettings;
  }

  /** Hair fade (ZONE_HAIR tattoo) at this index of the fade list: a plain list, applied free */
  async changeFade(index: number): Promise<void> {
    const fade = this.settings?.tattoos.items[FADE_ZONE]?.[index];
    if (!this.data || !fade) return;
    const tattoos = withFade($state.snapshot(this.data.tattoos), { ...fade });
    await post('appearance_apply_tattoo', tattoos);
    if (this.data) this.data.tattoos = tattoos;
  }

  /** Feature randomize: a random head within the current ranges and blacklists */
  async randomize(): Promise<void> {
    if (!this.data || !this.settings) return;
    const randomized = randomizeAppearance($state.snapshot(this.data) as PedAppearance, $state.snapshot(this.settings) as AppearanceSettings, this.isMale);
    Object.assign(this.data, randomized);

    send('appearance_change_head_blend', randomized.headBlend);
    send('appearance_change_face_feature', randomized.faceFeatures);
    send('appearance_change_head_overlay', randomized.headOverlays);
    send('appearance_change_eye_color', randomized.eyeColor);

    const visit = this.#visit;
    let hairSettings = await post('appearance_change_hair', randomized.hair);
    const texture = allowedTexture(randomized.hair.texture, hairSettings);
    if (texture !== randomized.hair.texture) {
      const allowed = { ...randomized.hair, texture };
      if (visit === this.#visit && this.data) this.data.hair = allowed;
      hairSettings = await post('appearance_change_hair', allowed);
    }
    if (visit === this.#visit && this.settings) this.settings.hair = hairSettings;
  }

  // ---- clothes ----

  componentSettings(id: number): ComponentSettings | undefined {
    return this.settings?.components.find(c => c.component_id === id);
  }

  propSettings(id: number): PropSettings | undefined {
    return this.settings?.props.find(p => p.prop_id === id);
  }

  #setComponentSettings(settings: ComponentSettings): void {
    if (!this.settings) return;
    const index = this.settings.components.findIndex(c => c.component_id === settings.component_id);
    if (index === -1) this.settings.components.push(settings);
    else this.settings.components[index] = settings;
  }

  #setPropSettings(settings: PropSettings): void {
    if (!this.settings) return;
    const index = this.settings.props.findIndex(p => p.prop_id === settings.prop_id);
    if (index === -1) this.settings.props.push(settings);
    else this.settings.props[index] = settings;
  }

  /** New drawable (texture 0, or the first allowed one); applies the components the game changed with it (autoArms) */
  async changeComponentDrawable(id: number, drawable: number): Promise<void> {
    const component = this.data?.components.find(c => c.component_id === id);
    if (!component) return;
    const visit = this.#visit;
    const requested = { ...$state.snapshot(component), drawable, texture: 0 };
    Object.assign(component, requested);

    const { settings, linkedComponents } = splitLinked(await post('appearance_change_component', requested));
    if (visit !== this.#visit) return;

    let finalSettings = settings;
    const texture = allowedTexture(requested.texture, settings);
    if (texture !== requested.texture) {
      component.texture = texture;
      finalSettings = splitLinked(await post('appearance_change_component', { ...requested, texture })).settings;
      if (visit !== this.#visit) return;
    }

    for (const linked of linkedComponents) {
      const target = this.data?.components.find(c => c.component_id === linked.component.component_id);
      if (target) Object.assign(target, linked.component);
      this.#setComponentSettings(linked.settings);
    }
    this.#setComponentSettings(finalSettings);
  }

  async changeComponentTexture(id: number, texture: number): Promise<void> {
    const component = this.data?.components.find(c => c.component_id === id);
    if (!component) return;
    const visit = this.#visit;
    component.texture = texture;
    const { settings } = splitLinked(await post('appearance_change_component', $state.snapshot(component)));
    if (visit === this.#visit) this.#setComponentSettings(settings);
  }

  async changePropDrawable(id: number, drawable: number): Promise<void> {
    const prop = this.data?.props.find(p => p.prop_id === id);
    if (!prop) return;
    const visit = this.#visit;
    const requested = { ...$state.snapshot(prop), drawable, texture: 0 };
    Object.assign(prop, requested);

    let settings = await post('appearance_change_prop', requested);
    if (visit !== this.#visit) return;
    const texture = allowedTexture(requested.texture, settings);
    if (texture !== requested.texture) {
      prop.texture = texture;
      settings = await post('appearance_change_prop', { ...requested, texture });
      if (visit !== this.#visit) return;
    }
    this.#setPropSettings(settings);
  }

  async changePropTexture(id: number, texture: number): Promise<void> {
    const prop = this.data?.props.find(p => p.prop_id === id);
    if (!prop) return;
    const visit = this.#visit;
    prop.texture = texture;
    const settings = await post('appearance_change_prop', $state.snapshot(prop));
    if (visit === this.#visit) this.#setPropSettings(settings);
  }

  // ---- tattoos ----

  /** Shop tattoos for the ped's gender, without the hair fades (those are picked with the hair) */
  shopTattoos = $derived.by((): TattooList => {
    const items: TattooList = {};
    const all = this.settings?.tattoos.items ?? {};
    for (const zone of Object.keys(all)) {
      if (zone === FADE_ZONE) continue;
      items[zone] = all[zone].filter(tattoo => (this.isMale ? tattoo.hashMale : tattoo.hashFemale) !== '');
    }
    return items;
  });

  previewTattoo(tattoo: Tattoo, opacity: number): void {
    if (!this.data) return;
    send('appearance_preview_tattoo', { data: $state.snapshot(this.data.tattoos), tattoo: previewOf(tattoo, opacity) });
  }

  /** A purchase: with Config.ChargePerTattoo the server may decline it (keep the previous list) */
  async applyTattoo(tattoo: Tattoo, opacity: number): Promise<void> {
    if (!this.data) return;
    const tattoos = withTattoo($state.snapshot(this.data.tattoos), tattoo, opacity);
    const applied = await post('appearance_apply_tattoo', { tattoo: previewOf(tattoo, opacity), updatedTattoos: tattoos });
    if (!this.data) return;
    if (applied) this.data.tattoos = tattoos;
    else this.showNotice(this.locales.editor.tattooDeclined);
  }

  async deleteTattoo(tattoo: Tattoo): Promise<void> {
    if (!this.data) return;
    const tattoos = withoutTattoo($state.snapshot(this.data.tattoos), tattoo);
    await post('appearance_delete_tattoo', tattoos);
    if (this.data) this.data.tattoos = tattoos;
  }

  async clearTattoos(): Promise<void> {
    if (!this.data) return;
    const tattoos = withoutTattoos($state.snapshot(this.data.tattoos));
    await post('appearance_delete_tattoo', tattoos);
    if (this.data) this.data.tattoos = tattoos;
  }
}

export const store = new AppearanceStore();
