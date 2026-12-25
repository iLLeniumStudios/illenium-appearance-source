import type {
  CameraKey,
  ComponentConfig,
  PedFaceFeatures,
  PedHeadOverlays,
  PropConfig,
  UIFeatureFlags,
} from '@illenium-appearance/contract';
import { isFeatureEnabled } from '@illenium-appearance/contract';
import { isFreemode, slotSettings, type SlotRef } from './editor/appearance';
import type { EditorData } from './editor/useEditor';
import { FADE_ZONE } from './editor/tattooList';
import type { AppLocales } from './locales/en';

/** The tabs of the body list; an editor with one group shows none */
export type SectionGroup = 'character' | 'barber' | 'clothing' | 'outfits' | 'tattoos';

export type OverlayKey = keyof PedHeadOverlays;

interface SectionBase {
  id: string;
  group: SectionGroup;
  label: string;
  /** Camera preset the section turns to (body-part focus) */
  camera: Exclude<CameraKey, 'current'>;
}

/** One row of the body list */
export type Section = SectionBase &
  (
    | { kind: 'model' | 'parents' | 'hair' | 'eyes' | 'outfits' }
    | { kind: 'region'; region: FaceRegion }
    | { kind: 'overlay'; overlay: OverlayKey }
    | { kind: 'slot'; slot: SlotRef }
    | { kind: 'zone'; zone: string }
  );

interface SlotDefinition {
  slot: SlotRef;
  /** Menu config toggle; undefined: shown for non-freemode peds only (their head) */
  config?: { components: keyof ComponentConfig } | { props: keyof PropConfig };
  label: (locales: AppLocales) => string;
  camera: Section['camera'];
}

/** Clothing slots top to bottom, the order players scan a body in */
export const CLOTHING_SLOTS: readonly SlotDefinition[] = [
  { slot: { kind: 'prop', id: 0 }, config: { props: 'hats' }, label: l => l.props.hats, camera: 'head' },
  { slot: { kind: 'prop', id: 1 }, config: { props: 'glasses' }, label: l => l.props.glasses, camera: 'head' },
  { slot: { kind: 'prop', id: 2 }, config: { props: 'ear' }, label: l => l.props.ear, camera: 'head' },
  {
    slot: { kind: 'component', id: 1 },
    config: { components: 'masks' },
    label: l => l.components.mask,
    camera: 'head',
  },
  { slot: { kind: 'component', id: 0 }, label: l => l.components.head, camera: 'head' },
  {
    slot: { kind: 'component', id: 11 },
    config: { components: 'jackets' },
    label: l => l.components.jackets,
    camera: 'body',
  },
  {
    slot: { kind: 'component', id: 8 },
    config: { components: 'shirts' },
    label: l => l.components.shirt,
    camera: 'body',
  },
  {
    slot: { kind: 'component', id: 3 },
    config: { components: 'upperBody' },
    label: l => l.components.upperBody,
    camera: 'body',
  },
  {
    slot: { kind: 'component', id: 7 },
    config: { components: 'scarfAndChains' },
    label: l => l.components.scarfAndChains,
    camera: 'body',
  },
  {
    slot: { kind: 'component', id: 9 },
    config: { components: 'bodyArmor' },
    label: l => l.components.bodyArmor,
    camera: 'body',
  },
  {
    slot: { kind: 'component', id: 10 },
    config: { components: 'decals' },
    label: l => l.components.decals,
    camera: 'body',
  },
  { slot: { kind: 'component', id: 5 }, config: { components: 'bags' }, label: l => l.components.bags, camera: 'body' },
  { slot: { kind: 'prop', id: 6 }, config: { props: 'watches' }, label: l => l.props.watches, camera: 'body' },
  { slot: { kind: 'prop', id: 7 }, config: { props: 'bracelets' }, label: l => l.props.bracelets, camera: 'body' },
  {
    slot: { kind: 'component', id: 4 },
    config: { components: 'lowerBody' },
    label: l => l.components.lowerBody,
    camera: 'bottom',
  },
  {
    slot: { kind: 'component', id: 6 },
    config: { components: 'shoes' },
    label: l => l.components.shoes,
    camera: 'bottom',
  },
];

type Features = AppLocales['faceFeatures'];

export interface FaceRegion {
  id: string;
  title: (features: Features) => string;
  features: readonly [keyof PedFaceFeatures, (features: Features) => string][];
}

/** Face features by region, top of the head down */
export const FACE_REGIONS: readonly FaceRegion[] = [
  {
    id: 'eyebrows',
    title: f => f.eyebrows.title,
    features: [
      ['eyeBrownHigh', f => f.eyebrows.height],
      ['eyeBrownForward', f => f.eyebrows.depth],
    ],
  },
  {
    id: 'eyesAndMouth',
    title: f => f.eyesAndMouth.title,
    features: [
      ['eyesOpening', f => f.eyesAndMouth.eyesOpening],
      ['lipsThickness', f => f.eyesAndMouth.lipsThickness],
    ],
  },
  {
    id: 'nose',
    title: f => f.nose.title,
    features: [
      ['noseWidth', f => f.nose.width],
      ['nosePeakHigh', f => f.nose.peakHeight],
      ['nosePeakSize', f => f.nose.size],
      ['noseBoneHigh', f => f.nose.boneHeight],
      ['nosePeakLowering', f => f.nose.height],
      ['noseBoneTwist', f => f.nose.boneTwist],
    ],
  },
  {
    id: 'cheeks',
    title: f => f.cheeks.title,
    features: [
      ['cheeksBoneHigh', f => f.cheeks.boneHeight],
      ['cheeksBoneWidth', f => f.cheeks.boneWidth],
      ['cheeksWidth', f => f.cheeks.width],
    ],
  },
  {
    id: 'jaw',
    title: f => f.jaw.title,
    features: [
      ['jawBoneWidth', f => f.jaw.width],
      ['jawBoneBackSize', f => f.jaw.size],
    ],
  },
  {
    id: 'chin',
    title: f => f.chin.title,
    features: [
      ['chinBoneLowering', f => f.chin.lowering],
      ['chinBoneLenght', f => f.chin.length],
      ['chinBoneSize', f => f.chin.size],
      ['chinHole', f => f.chin.hole],
    ],
  },
  { id: 'neck', title: f => f.neck.title, features: [['neckThickness', f => f.neck.thickness]] },
];

/** Head overlays as the barber offers them, and their index in the game (image kind "overlay") */
export const OVERLAYS: readonly { key: OverlayKey; index: number; camera?: Section['camera'] }[] = [
  { key: 'beard', index: 1 },
  { key: 'eyebrows', index: 2 },
  { key: 'chestHair', index: 10, camera: 'body' },
  { key: 'makeUp', index: 4 },
  { key: 'blush', index: 5 },
  { key: 'lipstick', index: 8 },
  { key: 'complexion', index: 6 },
  { key: 'blemishes', index: 0 },
  { key: 'ageing', index: 3 },
  { key: 'sunDamage', index: 7 },
  { key: 'moleAndFreckles', index: 9 },
  { key: 'bodyBlemishes', index: 11, camera: 'body' },
  { key: 'addBodyBlemishes', index: 12, camera: 'body' },
];

/** Tracker slot (Config: a tracked player's anklet / chain slot) */
const TRACKER_COMPONENT = 7;

const ZONE_ORDER = ['ZONE_HEAD', 'ZONE_TORSO', 'ZONE_LEFT_ARM', 'ZONE_RIGHT_ARM', 'ZONE_LEFT_LEG', 'ZONE_RIGHT_LEG'];
const ZONE_CAMERA: Record<string, Section['camera']> = {
  ZONE_HEAD: 'head',
  ZONE_LEFT_LEG: 'bottom',
  ZONE_RIGHT_LEG: 'bottom',
};

/** The ped's gender for tattoo hashes: a design without a hash for it is not offered */
export const tattooHashKey = (model: string): 'hashMale' | 'hashFemale' =>
  model === 'mp_f_freemode_01' ? 'hashFemale' : 'hashMale';

/** The rows the body list offers for this visit: the menu config, the ped and the negotiated features decide */
export function buildSections(
  editor: EditorData,
  features: UIFeatureFlags | undefined,
  locales: AppLocales,
): Section[] {
  const { config, settings, data } = editor;
  const { ui } = locales;
  const freemode = isFreemode(data.model);
  const sections: Section[] = [];

  if (config.ped)
    sections.push({ id: 'model', kind: 'model', group: 'character', label: ui.shell.model, camera: 'default' });
  if (freemode && config.headBlend)
    sections.push({ id: 'parents', kind: 'parents', group: 'character', label: ui.heritage.parents, camera: 'head' });
  if (freemode && config.faceFeatures) {
    for (const region of FACE_REGIONS)
      sections.push({
        id: `face:${region.id}`,
        kind: 'region',
        group: 'character',
        label: region.title(locales.faceFeatures),
        camera: 'head',
        region,
      });
  }

  if (config.headOverlays) {
    sections.push({ id: 'hair', kind: 'hair', group: 'barber', label: ui.shell.hair, camera: 'head' });
    if (freemode) {
      sections.push({ id: 'eyes', kind: 'eyes', group: 'barber', label: ui.appearance.eyes, camera: 'head' });
      for (const { key, camera } of OVERLAYS) {
        // Overlay 12 comes with Lua 7.0
        if (settings.headOverlays[key])
          sections.push({
            id: `overlay:${key}`,
            kind: 'overlay',
            group: 'barber',
            label: locales.headOverlays[key] ?? key,
            camera: camera ?? 'head',
            overlay: key,
          });
      }
    }
  }

  for (const definition of CLOTHING_SLOTS) {
    const { slot } = definition;
    const enabled = !definition.config
      ? config.components && !freemode
      : 'components' in definition.config
        ? config.components && config.componentConfig[definition.config.components]
        : config.props && config.propConfig[definition.config.props];
    if (!enabled || (slot.kind === 'component' && slot.id === TRACKER_COMPONENT && config.hasTracker)) continue;
    if (!slotSettings(settings, slot)) continue;
    sections.push({
      id: `${slot.kind}:${slot.id}`,
      kind: 'slot',
      group: 'clothing',
      label: definition.label(locales),
      camera: definition.camera,
      slot,
    });
  }

  const outfits = isFeatureEnabled(features, 'outfitsInEditor') && config.components;
  const starters = isFeatureEnabled(features, 'starterOutfits') && !!config.starterOutfits;
  if (outfits || starters)
    sections.push({
      id: 'outfits',
      kind: 'outfits',
      group: 'outfits',
      label: ui.shell.groups.outfits,
      camera: 'default',
    });

  if (freemode && config.tattoos) {
    const zones = Object.keys(settings.tattoos.items)
      .filter(zone => zone !== FADE_ZONE)
      .sort((a, b) => (ZONE_ORDER.indexOf(a) + 1 || 99) - (ZONE_ORDER.indexOf(b) + 1 || 99));
    for (const zone of zones) {
      sections.push({
        id: `zone:${zone}`,
        kind: 'zone',
        group: 'tattoos',
        label: locales.tattoos.items[zone] ?? zone,
        camera: ZONE_CAMERA[zone] ?? 'body',
        zone,
      });
    }
  }

  return sections;
}
