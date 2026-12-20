import { describe, expect, it, vi } from 'vitest';
import type { ThumbnailPage } from '@illenium-appearance/contract';
import { pagesFor, ThumbnailStore } from './thumbnails';

const TOPS = { kind: 'component', id: 11 } as const;

/** Lets the store's request chains (mocked fetch -> then) settle; no clock involved */
const flush = async () => {
  for (let step = 0; step < 10; step++) await Promise.resolve();
};

const page = (from: number, to: number, textures: number[] = [0]): ThumbnailPage => ({
  count: 410,
  entries: Array.from({ length: to - from + 1 }, (_, index) => from + index)
    .filter(drawable => drawable !== 4)
    .map(drawable => ({ drawable, url: `img/${drawable}.png`, textures })),
});

describe('pagesFor', () => {
  it('covers a range that crosses a page boundary', () => {
    expect(pagesFor(150, 250)).toEqual([0, 1]);
    expect(pagesFor(0, 199)).toEqual([0]);
    expect(pagesFor(400, 410)).toEqual([2]);
  });

  it('asks for nothing when the range is empty', () => {
    expect(pagesFor(5, 4)).toEqual([]);
  });
});

describe('ThumbnailStore (NUI API 2)', () => {
  it('loads each page once while it is visible again and again', async () => {
    const fetchPage = vi.fn(async ({ from, to }: { from: number; to: number }) => page(from, Math.min(to, 409)));
    const store = new ThumbnailStore({ page: fetchPage, pageImages: true }, 'mp_m_freemode_01');
    store.ensureRange(TOPS, 10, 30);
    store.ensureRange(TOPS, 12, 40);
    await flush();
    store.ensureRange(TOPS, 190, 210);
    await flush();
    expect(fetchPage.mock.calls.map(([request]) => [request.from, request.to])).toEqual([
      [0, 199],
      [200, 399],
    ]);
    expect(store.url(TOPS, 12)).toBe('img/12.png');
  });

  it('shows the number for a drawable without an image and for an image that failed to load', async () => {
    const store = new ThumbnailStore({ page: async ({ from, to }) => page(from, to), pageImages: true }, 'mp_m_freemode_01');
    store.ensureRange(TOPS, 0, 10);
    await flush();
    expect(store.url(TOPS, 4)).toBeUndefined();
    store.markFailed('img/5.png');
    expect(store.url(TOPS, 5)).toBeUndefined();
    expect(store.url(TOPS, 6)).toBe('img/6.png');
  });

  it('asks again for a page whose request failed', async () => {
    const fetchPage = vi.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValue(page(0, 20));
    const store = new ThumbnailStore({ page: fetchPage, pageImages: true }, 'mp_m_freemode_01');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    store.ensureRange(TOPS, 0, 20);
    await flush();
    store.ensureRange(TOPS, 0, 20);
    await flush();
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(store.url(TOPS, 3)).toBe('img/3.png');
  });

  it("uses a texture's own image only when the entry lists it, else texture 0's", async () => {
    const one = vi.fn(async ({ texture }: { texture: number }) => ({ url: `img/7_${texture}.png` }));
    const store = new ThumbnailStore({ page: async ({ from, to }) => page(from, to, [0, 2]), pageImages: true, one }, 'mp_m_freemode_01');
    store.ensureRange(TOPS, 0, 10);
    await flush();
    expect(store.url(TOPS, 7, 1)).toBe('img/7.png');
    // Texture 2 has its own capture: fetched once, shown when it arrives
    expect(store.url(TOPS, 7, 2)).toBeUndefined();
    await flush();
    expect(store.url(TOPS, 7, 2)).toBe('img/7_2.png');
    store.url(TOPS, 7, 2);
    expect(one).toHaveBeenCalledTimes(1);
  });
});

describe('ThumbnailStore prices', () => {
  it('takes prices from the pages while images come from the templates (no thumbnail API)', async () => {
    const store = new ThumbnailStore(
      {
        page: async () => ({ entries: [], count: 30, prices: [{ drawable: 3, price: 250 }, { drawable: 4, price: 0 }] }),
        templates: { component: 'c/{id}/{drawable}.png', prop: 'p/{id}/{drawable}.png', perTexture: false },
      },
      'mp_m_freemode_01',
    );
    expect(store.price(TOPS, 3)).toBeUndefined();
    store.ensureRange(TOPS, 0, 29);
    await flush();
    expect(store.price(TOPS, 3)).toBe(250);
    expect(store.price(TOPS, 4)).toBe(0);
    expect(store.price(TOPS, 5)).toBeUndefined();
    expect(store.url(TOPS, 3)).toBe('c/11/3.png');
  });
});

describe('ThumbnailStore (6.x templates)', () => {
  it('fills the URL template and has no image for a removed prop', () => {
    const store = new ThumbnailStore(
      { templates: { component: 'c/{id}/{drawable}{textureSuffix}.png', prop: 'p/{id}/{drawable}_{texture}.png', perTexture: true } },
      'mp_f_freemode_01',
    );
    expect(store.url(TOPS, 20, 3)).toBe('c/11/20_3.png');
    expect(store.url({ kind: 'prop', id: 0 }, -1)).toBeUndefined();
  });
});

describe('ThumbnailStore names (feature clothingNames)', () => {
  it('loads a page of names once, answers them per drawable and leaves add-ons nameless', async () => {
    const fetchNames = vi.fn(async ({ from }: { from: number }) => ({ names: [{ drawable: from + 30, name: 'Black Smooth Fitted' }] }));
    const store = new ThumbnailStore({ names: fetchNames }, 'mp_m_freemode_01');
    const changed = vi.fn();
    store.subscribe(changed);
    store.ensureNames(TOPS, 0, 40);
    store.ensureNames(TOPS, 10, 60);
    await flush();
    expect(fetchNames).toHaveBeenCalledTimes(1);
    expect(store.name(TOPS, 30)).toBe('Black Smooth Fitted');
    expect(store.name(TOPS, 31)).toBeUndefined();
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('never asks for hair names and does nothing without the feature', () => {
    const fetchNames = vi.fn(async () => ({ names: [] }));
    new ThumbnailStore({ names: fetchNames }, 'mp_m_freemode_01').ensureNames({ kind: 'component', id: 2 }, 0, 10);
    expect(fetchNames).not.toHaveBeenCalled();
    const plain = new ThumbnailStore({}, 'mp_m_freemode_01');
    plain.ensureNames(TOPS, 0, 10);
    expect(plain.named).toBe(false);
  });

  it('asks again for a page that failed', async () => {
    const fetchNames = vi.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({ names: [{ drawable: 5, name: 'Hoodie' }] });
    const store = new ThumbnailStore({ names: fetchNames }, 'mp_m_freemode_01');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    store.ensureNames(TOPS, 0, 10);
    await flush();
    store.ensureNames(TOPS, 0, 10);
    await flush();
    expect(store.name(TOPS, 5)).toBe('Hoodie');
  });
});
