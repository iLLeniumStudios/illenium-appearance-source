import type { ComponentType } from 'react';
import type { CameraKey, ComponentConfig, PropConfig, UIFeatureFlags } from '@illenium-appearance/contract';
import { isFeatureEnabled } from '@illenium-appearance/contract';
import { allowedValues, isFreemode, type SlotRef } from './editor/appearance';
import type { EditorData } from './editor/useEditor';
import { FADE_ZONE } from './editor/tattooList';
import type { AppLocales } from './locales/en';
import * as Icons from './icons';
import type { IconProps } from './icons';

export type SectionGroup = 'character' | 'clothing' | 'outfits' | 'tattoos';

export type SectionKind = 'model' | 'heritage' | 'face' | 'hair' | 'facialHair' | 'skin' | 'makeup' | 'slot' | 'outfits' | 'zone';

export interface Section {
  id: string;
  kind: SectionKind;
  group: SectionGroup;
  label: string;
  icon: ComponentType<IconProps>;
  /** Camera preset the section turns to (body-part focus) */
  camera: Exclude<CameraKey, 'current'>;
  /** Number shown in the rail: drawables of a slot, designs of a tattoo zone */
  count?: number;
  slot?: SlotRef;
  zone?: string;
}

interface SlotDefinition {
  slot: SlotRef;
  /** Menu config toggle; undefined: shown for non-freemode peds only (their head) */
  config?: { components: keyof ComponentConfig } | { props: keyof PropConfig };
  label: (locales: AppLocales) => string;
  icon: ComponentType<IconProps>;
  camera: Section['camera'];
}

/** Clothing slots top to bottom, the order players scan a body in */
export const CLOTHING_SLOTS: readonly SlotDefinition[] = [
  { slot: { kind: 'prop', id: 0 }, config: { props: 'hats' }, label: l => l.props.hats, icon: Icons.IconHat, camera: 'head' },
  { slot: { kind: 'prop', id: 1 }, config: { props: 'glasses' }, label: l => l.props.glasses, icon: Icons.IconGlasses, camera: 'head' },
  { slot: { kind: 'prop', id: 2 }, config: { props: 'ear' }, label: l => l.props.ear, icon: Icons.IconEar, camera: 'head' },
  { slot: { kind: 'component', id: 1 }, config: { components: 'masks' }, label: l => l.components.mask, icon: Icons.IconMask, camera: 'head' },
  { slot: { kind: 'component', id: 0 }, label: l => l.components.head, icon: Icons.IconHead, camera: 'head' },
  { slot: { kind: 'component', id: 11 }, config: { components: 'jackets' }, label: l => l.components.jackets, icon: Icons.IconTop, camera: 'body' },
  { slot: { kind: 'component', id: 8 }, config: { components: 'shirts' }, label: l => l.components.shirt, icon: Icons.IconShirt, camera: 'body' },
  { slot: { kind: 'component', id: 3 }, config: { components: 'upperBody' }, label: l => l.components.upperBody, icon: Icons.IconArms, camera: 'body' },
  { slot: { kind: 'component', id: 7 }, config: { components: 'scarfAndChains' }, label: l => l.components.scarfAndChains, icon: Icons.IconChain, camera: 'body' },
  { slot: { kind: 'component', id: 9 }, config: { components: 'bodyArmor' }, label: l => l.components.bodyArmor, icon: Icons.IconVest, camera: 'body' },
  { slot: { kind: 'component', id: 10 }, config: { components: 'decals' }, label: l => l.components.decals, icon: Icons.IconDecal, camera: 'body' },
  { slot: { kind: 'component', id: 5 }, config: { components: 'bags' }, label: l => l.components.bags, icon: Icons.IconBag, camera: 'body' },
  { slot: { kind: 'prop', id: 6 }, config: { props: 'watches' }, label: l => l.props.watches, icon: Icons.IconWatch, camera: 'body' },
  { slot: { kind: 'prop', id: 7 }, config: { props: 'bracelets' }, label: l => l.props.bracelets, icon: Icons.IconBracelet, camera: 'body' },
  { slot: { kind: 'component', id: 4 }, config: { components: 'lowerBody' }, label: l => l.components.lowerBody, icon: Icons.IconLegs, camera: 'bottom' },
  { slot: { kind: 'component', id: 6 }, config: { components: 'shoes' }, label: l => l.components.shoes, icon: Icons.IconShoes, camera: 'bottom' },
];

/** Tracker slot (Config: a tracked player's anklet / chain slot) */
const TRACKER_COMPONENT = 7;

const ZONE_ORDER = ['ZONE_HEAD', 'ZONE_TORSO', 'ZONE_LEFT_ARM', 'ZONE_RIGHT_ARM', 'ZONE_LEFT_LEG', 'ZONE_RIGHT_LEG'];
const ZONE_CAMERA: Record<string, Section['camera']> = { ZONE_HEAD: 'head', ZONE_LEFT_LEG: 'bottom', ZONE_RIGHT_LEG: 'bottom' };

/** The ped's gender for tattoo hashes: a design without a hash for it is not offered */
export const tattooHashKey = (model: string): 'hashMale' | 'hashFemale' =>
  model === 'mp_f_freemode_01' ? 'hashFemale' : 'hashMale';

/** The sections the rail offers for this visit: the menu config, the ped and the negotiated features decide */
export function buildSections(editor: EditorData, features: UIFeatureFlags | undefined, locales: AppLocales): Section[] {
  const { config, settings, data } = editor;
  const shell = locales.ui.shell;
  const freemode = isFreemode(data.model);
  const sections: Section[] = [];
  const character = (kind: SectionKind, label: string, icon: Section['icon'], camera: Section['camera'] = 'head') =>
    sections.push({ id: kind, kind, group: 'character', label, icon, camera });

  if (config.ped) character('model', shell.model, Icons.IconPerson, 'default');
  if (freemode && config.headBlend) character('heritage', shell.heritage, Icons.IconHeritage);
  if (freemode && config.faceFeatures) character('face', shell.face, Icons.IconFace);
  if (config.headOverlays) {
    character('hair', shell.hair, Icons.IconScissors);
    if (freemode) {
      character('facialHair', shell.facialHair, Icons.IconBeard);
      character('skin', shell.skin, Icons.IconEye);
      character('makeup', shell.makeup, Icons.IconLipstick);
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
    const slotSettings =
      slot.kind === 'component'
        ? settings.components.find(c => c.component_id === slot.id)
        : settings.props.find(p => p.prop_id === slot.id);
    if (!slotSettings) continue;
    const { min, max } = slotSettings.drawable;
    sections.push({
      id: `${slot.kind}:${slot.id}`,
      kind: 'slot',
      group: 'clothing',
      label: definition.label(locales),
      icon: definition.icon,
      camera: definition.camera,
      count: allowedValues(min, max, slotSettings.blacklist.drawables).filter(value => value >= 0).length,
      slot,
    });
  }

  const outfits = isFeatureEnabled(features, 'outfitsInEditor') && config.components;
  const starters = isFeatureEnabled(features, 'starterOutfits') && !!config.starterOutfits;
  if (outfits || starters) {
    sections.push({ id: 'outfits', kind: 'outfits', group: 'outfits', label: shell.groups.outfits, icon: Icons.IconHanger, camera: 'default' });
  }

  if (freemode && config.tattoos) {
    const hash = tattooHashKey(data.model);
    const zones = Object.keys(settings.tattoos.items)
      .filter(zone => zone !== FADE_ZONE)
      .sort((a, b) => (ZONE_ORDER.indexOf(a) + 1 || 99) - (ZONE_ORDER.indexOf(b) + 1 || 99));
    for (const zone of zones) {
      sections.push({
        id: `zone:${zone}`,
        kind: 'zone',
        group: 'tattoos',
        label: locales.tattoos.items[zone] ?? zone,
        icon: Icons.IconNeedle,
        camera: ZONE_CAMERA[zone] ?? 'body',
        count: settings.tattoos.items[zone].filter(tattoo => tattoo[hash] !== '').length,
        zone,
      });
    }
  }

  return sections;
}
