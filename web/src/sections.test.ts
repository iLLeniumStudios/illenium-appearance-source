import { describe, expect, it } from 'vitest';
import type { AppearanceSettings, CustomizationConfig, PedAppearance, Tattoo } from '@illenium-appearance/contract';
import { buildSections } from './sections';
import en from './locales/en';
import type { EditorData } from './editor/useEditor';

const slot = (id: number, max = 20) => ({ drawable: { min: 0, max }, texture: { min: 0, max: 3 }, blacklist: { drawables: [], textures: [] } });

const tattoo = (zone: string, index: number, female = true): Tattoo => ({
  name: `${zone}_${index}`,
  label: `Design ${index}`,
  zone,
  collection: 'c',
  hashMale: `M_${index}`,
  hashFemale: female ? `F_${index}` : '',
  opacity: 1,
});

const config = (overrides: Partial<CustomizationConfig> = {}): CustomizationConfig => ({
  ped: false,
  headBlend: false,
  faceFeatures: false,
  headOverlays: false,
  components: true,
  props: false,
  tattoos: false,
  enableExit: true,
  hasTracker: false,
  automaticFade: false,
  componentConfig: {
    masks: true, upperBody: true, lowerBody: true, bags: true, shoes: true, scarfAndChains: true, shirts: true, bodyArmor: true, decals: true, jackets: true,
  },
  propConfig: { hats: true, glasses: true, ear: true, watches: true, bracelets: true },
  ...overrides,
});

const editor = (model: string, overrides: Partial<CustomizationConfig> = {}): EditorData => {
  const settings = {
    components: [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(id => ({ component_id: id, ...slot(id, id === 1 ? 10 : 20) })),
    props: [0, 1].map(id => ({ prop_id: id, ...slot(id), drawable: { min: -1, max: 9 } })),
    tattoos: {
      items: { ZONE_TORSO: [tattoo('ZONE_TORSO', 0), tattoo('ZONE_TORSO', 1, false)], ZONE_HEAD: [tattoo('ZONE_HEAD', 0)], ZONE_HAIR: [tattoo('ZONE_HAIR', 0)] },
      opacity: { min: 0.1, max: 1, factor: 0.1 },
    },
  } as unknown as AppearanceSettings;
  const data = { model } as PedAppearance;
  return { config: config(overrides), settings, data, initial: data };
};

const ids = (sections: { id: string }[]) => sections.map(section => section.id);

describe('buildSections', () => {
  it('hides the chains slot while a tracker sits there', () => {
    expect(ids(buildSections(editor('mp_m_freemode_01'), {}, en))).toContain('component:7');
    expect(ids(buildSections(editor('mp_m_freemode_01', { hasTracker: true }), {}, en))).not.toContain('component:7');
  });

  it('offers the head slot, not heritage, on a non-freemode ped', () => {
    const sections = ids(buildSections(editor('a_m_y_hipster_01', { headBlend: true }), {}, en));
    expect(sections).toContain('component:0');
    expect(sections).not.toContain('heritage');
    expect(ids(buildSections(editor('mp_m_freemode_01', { headBlend: true }), {}, en))).toEqual(expect.arrayContaining(['heritage']));
  });

  it('counts the drawables the blacklist allows, not the "no prop" entry', () => {
    const hats = buildSections(editor('mp_m_freemode_01', { props: true }), {}, en).find(section => section.id === 'prop:0');
    expect(hats?.count).toBe(10);
  });

  it('lists tattoo zones head first, without the hair fade, counting designs for the ped\'s gender', () => {
    const zones = buildSections(editor('mp_f_freemode_01', { tattoos: true, components: false }), {}, en).filter(section => section.kind === 'zone');
    expect(zones.map(zone => [zone.zone, zone.count])).toEqual([
      ['ZONE_HEAD', 1],
      ['ZONE_TORSO', 1],
    ]);
  });

  it('shows outfits only when the server and the UI agreed on the feature', () => {
    expect(ids(buildSections(editor('mp_m_freemode_01'), { outfitsInEditor: false }, en))).not.toContain('outfits');
    expect(ids(buildSections(editor('mp_m_freemode_01'), { outfitsInEditor: true }, en))).toContain('outfits');
  });
});
