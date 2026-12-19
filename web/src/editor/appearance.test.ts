import { describe, expect, it } from 'vitest';
import type { PedAppearance } from '@illenium-appearance/contract';
import { allowedTexture, changedSlots, slotValue, withSlot } from './appearance';

const look = (components: [number, number, number][], props: [number, number, number][] = []): PedAppearance =>
  ({
    model: 'mp_m_freemode_01',
    components: components.map(([component_id, drawable, texture]) => ({ component_id, drawable, texture })),
    props: props.map(([prop_id, drawable, texture]) => ({ prop_id, drawable, texture })),
  }) as PedAppearance;

describe('allowedTexture', () => {
  it('keeps an allowed texture and replaces a blacklisted one with the first allowed', () => {
    const settings = { texture: { min: 0, max: 5 }, blacklist: { drawables: [], textures: [0, 1] } };
    expect(allowedTexture(3, settings)).toBe(3);
    expect(allowedTexture(0, settings)).toBe(2);
  });

  it('never picks -1, the "no prop" minimum props report', () => {
    expect(allowedTexture(0, { texture: { min: -1, max: 3 }, blacklist: { drawables: [], textures: [0] } })).toBe(1);
  });

  it('corrects a texture past the new drawable\'s range', () => {
    expect(allowedTexture(7, { texture: { min: 0, max: 2 }, blacklist: { drawables: [], textures: [] } })).toBe(0);
  });
});

describe('withSlot', () => {
  it('replaces one slot without changing the look it gets', () => {
    const before = look([[11, 4, 0], [4, 1, 0]]);
    const after = withSlot(before, { kind: 'component', id: 11 }, { drawable: 20, texture: 2 });
    expect(slotValue(after, { kind: 'component', id: 11 })).toEqual({ drawable: 20, texture: 2 });
    expect(slotValue(after, { kind: 'component', id: 4 })).toEqual({ drawable: 1, texture: 0 });
    expect(slotValue(before, { kind: 'component', id: 11 })).toEqual({ drawable: 4, texture: 0 });
  });

  it('reads a prop the look lacks as removed', () => {
    expect(slotValue(look([]), { kind: 'prop', id: 0 })).toEqual({ drawable: -1, texture: 0 });
  });
});

describe('changedSlots', () => {
  const slots = [
    { kind: 'component', id: 11 },
    { kind: 'prop', id: 0 },
  ] as const;

  it('lists slots whose drawable or texture changed', () => {
    const initial = look([[11, 4, 0]], [[0, 2, 0]]);
    expect(changedSlots(initial, look([[11, 4, 1]], [[0, 2, 0]]), slots)).toEqual([slots[0]]);
  });

  it('ignores the texture of a removed prop', () => {
    const initial = look([[11, 4, 0]], [[0, -1, 0]]);
    expect(changedSlots(initial, look([[11, 4, 0]], [[0, -1, 3]]), slots)).toEqual([]);
  });
});
