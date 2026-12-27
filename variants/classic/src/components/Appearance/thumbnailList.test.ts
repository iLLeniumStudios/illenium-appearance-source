import { describe, expect, it } from 'vitest';
import { thumbnailUrl, type ThumbnailSettings } from '@illenium-appearance/contract';
import { allowedDrawables, windowAround } from './thumbnailList';

describe('allowedDrawables', () => {
  it('skips blacklisted drawables and keeps the prop "none" entry', () => {
    expect(allowedDrawables(-1, 4, [0, 3])).toEqual([-1, 1, 2, 4]);
  });
});

describe('windowAround', () => {
  const values = [0, 1, 2, 4, 5, 6, 7, 9];

  it('centres on the current drawable', () => {
    expect(windowAround(values, 5, 5)).toEqual([2, 4, 5, 6, 7]);
  });

  it('stays inside the list at both ends', () => {
    expect(windowAround(values, 0, 5)).toEqual([0, 1, 2, 4, 5]);
    expect(windowAround(values, 9, 5)).toEqual([4, 5, 6, 7, 9]);
  });

  it('centres a drawable missing from the list on its position', () => {
    expect(windowAround(values, 3, 3)).toEqual([2, 4, 5]);
    expect(windowAround(values, 42, 3)).toEqual([6, 7, 9]);
  });
});

describe('thumbnailUrl', () => {
  const uz: ThumbnailSettings = {
    component: 'https://cfx-nui-uz_AutoShot/shots/male/{id}/{drawable}{textureSuffix}.png',
    prop: 'https://cfx-nui-uz_AutoShot/shots/male/prop_{id}/{drawable}{textureSuffix}.png',
    perTexture: true,
  };

  it('uses uz_AutoShot file names: no suffix for texture 0', () => {
    expect(thumbnailUrl(uz, 'component', 11, 5, 0)).toBe('https://cfx-nui-uz_AutoShot/shots/male/11/5.png');
    expect(thumbnailUrl(uz, 'component', 11, 5, 2)).toBe('https://cfx-nui-uz_AutoShot/shots/male/11/5_2.png');
    expect(thumbnailUrl(uz, 'prop', 0, 12, 1)).toBe('https://cfx-nui-uz_AutoShot/shots/male/prop_0/12_1.png');
  });

  it('shows texture 0 for every texture without per-texture images', () => {
    const settings = { ...uz, component: 'x/{id}/{drawable}_{texture}.webp', perTexture: false };
    expect(thumbnailUrl(settings, 'component', 4, 7, 3)).toBe('x/4/7_0.webp');
  });

  it('has no image for "no prop"', () => {
    expect(thumbnailUrl(uz, 'prop', 0, -1, 0)).toBeUndefined();
  });
});
