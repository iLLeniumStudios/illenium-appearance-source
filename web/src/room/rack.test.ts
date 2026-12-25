import { describe, expect, it, vi } from 'vitest';
import type { AppearanceSettings, ClothingItemsSettings, PedAppearance } from '@illenium-appearance/contract';
import type { EditorActions, EditorData } from '../editor/useEditor';
import en from '../locales/en';
import type { Section } from '../sections';
import { keptPieces } from './Closet';
import { buildRack, NOTHING } from './rack';

const jacket = { kind: 'component', id: 11 } as const;
const slotSection: Section = {
  id: 'component:11',
  kind: 'slot',
  group: 'clothing',
  label: 'Jackets',
  camera: 'body',
  slot: jacket,
};
const beardSection: Section = {
  id: 'overlay:beard',
  kind: 'overlay',
  group: 'barber',
  label: 'Beard',
  camera: 'head',
  overlay: 'beard',
};

const items: ClothingItemsSettings = {
  mode: 'wardrobe',
  basePrice: 0,
  prices: [],
  owned: [
    { ...jacket, drawable: 4, texture: 2, label: 'Red bomber', count: 1, worn: false },
    { ...jacket, drawable: 4, texture: 5, label: 'Blue bomber', count: 0, worn: true, condition: 12 },
  ],
  free: [{ ...jacket, all: false, drawables: [0, 15], takeOff: 15 }],
};

const editor = (drawable: number, texture: number, beard = { style: 3, opacity: 0 }): EditorData => {
  const data = {
    model: 'mp_m_freemode_01',
    components: [{ component_id: 11, drawable, texture }],
    props: [],
    headOverlays: { beard },
  } as unknown as PedAppearance;
  const settings = {
    components: [
      {
        component_id: 11,
        drawable: { min: 0, max: 20 },
        texture: { min: 0, max: 7 },
        blacklist: { drawables: [9], textures: [] },
      },
    ],
    props: [],
    headOverlays: { beard: { style: { min: 0, max: 5 }, opacity: { min: 0, max: 1, factor: 0.1 } } },
    clothingItems: items,
  } as unknown as AppearanceSettings;
  return { data, settings, initial: data } as EditorData;
};

const actions = () => ({ changeSlot: vi.fn(), changeHeadOverlay: vi.fn() });
const source = (data: EditorData, spies: ReturnType<typeof actions>) => ({
  editor: data,
  actions: spies as unknown as EditorActions,
  has: () => true,
});

describe('buildRack', () => {
  it('starts an owned piece in a colour the character has, and offers only those in the wardrobe', () => {
    const spies = actions();
    buildRack(slotSection, source(editor(0, 0), spies), en)?.pick(4);
    expect(spies.changeSlot).toHaveBeenCalledWith(jacket, { drawable: 4, texture: 2 });
    expect(buildRack(slotSection, source(editor(4, 5), spies), en)?.shades.values).toEqual([2, 5]);
  });

  it('leaves out blacklisted pieces', () => {
    expect(buildRack(slotSection, source(editor(0, 0), actions()), en)?.values).not.toContain(9);
  });

  it('shows an invisible beard as nothing, and makes a chosen one visible', () => {
    const spies = actions();
    const rack = buildRack(beardSection, source(editor(0, 0), spies), en);
    expect(rack?.value).toBe(NOTHING);
    rack?.pick(2);
    expect(spies.changeHeadOverlay).toHaveBeenLastCalledWith('beard', { style: 2, opacity: 1 });
  });
});

describe('keptPieces', () => {
  it('hangs what the character owns and does not wear, never the bare body', () => {
    expect(keptPieces(items, editor(4, 5), jacket).map(({ drawable, texture }) => [drawable, texture])).toEqual([
      [4, 2],
      [0, 0],
    ]);
  });

  it('hangs the worn piece back once it is off', () => {
    expect(keptPieces(items, editor(15, 0), jacket)).toContainEqual(
      expect.objectContaining({ drawable: 4, texture: 5, condition: 12 }),
    );
  });
});
