import { describe, expect, it } from 'vitest';
import { fmt, mergeLocales, resolveLocales } from './i18n';
import en from './en';

describe('resolveLocales', () => {
  it('keeps the bundled 2.x strings when the server sends a 6.x locale', () => {
    const merged = resolveLocales({ ...en, ui: undefined, ped: { title: 'Personnage', model: 'Modèle' } });
    expect(merged.ped.title).toBe('Personnage');
    expect(merged.ui.cart.title).toBe(en.ui.cart.title);
  });

  it('takes a partial translation of the 2.x strings and fills the rest from English', () => {
    const merged = resolveLocales({ ...en, ui: { cart: { title: 'Sac' } } } as never);
    expect(merged.ui.cart.title).toBe('Sac');
    expect(merged.ui.cart.total).toBe(en.ui.cart.total);
  });

  it('ignores a value of the wrong type', () => {
    expect(resolveLocales({ ...en, randomize: 3 } as never).randomize).toBe(en.randomize);
  });
});

describe('mergeLocales', () => {
  it('takes keys English lacks in data maps (tattoo zones, accounts) but not elsewhere', () => {
    const merged = mergeLocales({ zones: { ZONE_HEAD: 'Head' }, modal: { title: 'Save', nested: { a: 'b' } } }, {
      zones: { ZONE_HEAD: 'Kopf', ZONE_ADDON: 'Rücken' },
      modal: { stray: 'x' },
    });
    expect(merged.zones).toEqual({ ZONE_HEAD: 'Kopf', ZONE_ADDON: 'Rücken' });
    expect(merged.modal).toEqual({ title: 'Save', nested: { a: 'b' } });
  });
});

describe('fmt', () => {
  it('fills %d and %s in order and leaves missing ones', () => {
    expect(fmt('%d / %d saved', 3, 10)).toBe('3 / 10 saved');
    expect(fmt('%s is charged to %s.', '$980')).toBe('$980 is charged to %s.');
  });
});
