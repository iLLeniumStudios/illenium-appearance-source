import { describe, expect, it } from 'vitest';
import { clothingCart, type ClothingItemsSettings, type PedAppearance } from '@illenium-appearance/contract';
import { ownedOnlySettings } from './ClothingItems';

const settings = (mode: ClothingItemsSettings['mode']): ClothingItemsSettings => ({
  mode,
  basePrice: 100,
  prices: [
    { kind: 'component', id: 11, price: 60 },
    { kind: 'component', id: 6, price: 40 },
    { kind: 'prop', id: 0, price: 30 },
  ],
  owned: [
    { kind: 'component', id: 11, drawable: 5, texture: 0, label: 'Top #5', count: 0, worn: true },
    { kind: 'component', id: 11, drawable: 20, texture: 1, label: 'Top #20 (1)', count: 1, worn: false },
  ],
  free: [
    { kind: 'component', id: 3, all: true, drawables: [] },
    { kind: 'component', id: 11, all: false, drawables: [0, 15], takeOff: 15 },
  ],
});

const look = (components: [number, number, number][], props: [number, number, number][] = []): PedAppearance =>
  ({
    model: 'mp_m_freemode_01',
    components: components.map(([component_id, drawable, texture]) => ({ component_id, drawable, texture })),
    props: props.map(([prop_id, drawable, texture]) => ({ prop_id, drawable, texture })),
  }) as PedAppearance;

const initial = look([[2, 4, 0], [3, 1, 0], [6, 1, 0], [11, 5, 0]], [[0, -1, 0]]);

describe('clothingCart', () => {
  it('charges the store price plus each new piece; owned, free and unchanged pieces cost nothing', () => {
    const current = look([[2, 9, 0], [3, 7, 2], [6, 3, 0], [11, 20, 1]], [[0, 4, 0]]);
    const cart = clothingCart(settings('shop'), initial, current);
    expect(cart.lines.map(line => [line.piece.kind, line.piece.id, line.status, line.price])).toEqual([
      ['component', 6, 'buy', 40],
      ['component', 11, 'owned', 0],
      ['prop', 0, 'buy', 30],
    ]);
    expect(cart.total).toBe(170);
  });

  it('ignores the texture of a removed prop and reports missing pieces in the wardrobe', () => {
    const current = look([[2, 4, 0], [3, 1, 0], [6, 3, 0], [11, 5, 0]], [[0, -1, 3]]);
    const cart = clothingCart(settings('wardrobe'), initial, current);
    expect(cart.lines).toHaveLength(1);
    expect(cart.missing).toBe(1);
    expect(cart.total).toBe(0);
  });

  it('prices every piece of another model', () => {
    const current = { ...look([[6, 3, 0], [11, 15, 0]]), model: 'mp_f_freemode_01' } as PedAppearance;
    expect(clothingCart(settings('shop'), initial, current).total).toBe(140);
  });
});

describe('ownedOnlySettings', () => {
  const slot = {
    drawable: { min: 0, max: 25 },
    texture: { min: 0, max: 3 },
    blacklist: { drawables: [] as number[], textures: [] as number[] },
  };

  it('blacklists every top the character neither owns, wears nor gets for free', () => {
    const state = { settings: settings('wardrobe'), ownedOnly: true, initial };
    const filtered = ownedOnlySettings(state, 'component', 11, slot, 20);
    const allowed = Array.from({ length: 26 }, (_, d) => d).filter(d => !filtered.blacklist.drawables.includes(d));
    expect(allowed).toEqual([0, 5, 15, 20]);
    expect(filtered.blacklist.textures).toEqual([0, 2, 3]);
  });

  it('leaves whole free slots and an inactive filter alone', () => {
    expect(ownedOnlySettings({ settings: settings('wardrobe'), ownedOnly: true, initial }, 'component', 3, slot, 1)).toBe(slot);
    expect(ownedOnlySettings({ settings: settings('wardrobe'), ownedOnly: false, initial }, 'component', 11, slot, 1)).toBe(slot);
  });
});
