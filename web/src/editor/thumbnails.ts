import {
  THUMBNAIL_PAGE_SIZE,
  type ClothingName,
  thumbnailUrl,
  type ThumbnailEntry,
  type ThumbnailPage,
  type ThumbnailRequest,
  type ThumbnailSettings,
  type ThumbnailSlotKind,
} from '@illenium-appearance/contract';

/** Something with pictures: a clothing slot, hair (component 2) or a head overlay (kind "overlay", drawable = style) */
export interface ImageRef {
  kind: ThumbnailSlotKind;
  id: number;
}

/** Pages (THUMBNAIL_PAGE_SIZE drawables each) covering drawables `from`..`to` (inclusive) */
export function pagesFor(from: number, to: number, size = THUMBNAIL_PAGE_SIZE): number[] {
  if (to < from) return [];
  const pages: number[] = [];
  for (let page = Math.floor(Math.max(0, from) / size); page <= Math.floor(to / size); page++) pages.push(page);
  return pages;
}

export interface ThumbnailSource {
  /** NUI API 2: a page of a slot's images (feature thumbnailApi) and prices (clothing stores priced per piece) */
  page?: (request: { kind: ThumbnailSlotKind; id: number; from: number; to: number }) => Promise<ThumbnailPage>;
  /** The pages carry images (feature thumbnailApi); else images come from `templates` */
  pageImages?: boolean;
  /** NUI API 2: one texture's image */
  one?: (request: ThumbnailRequest) => Promise<{ url?: string }>;
  /** 6.x (feature thumbnails): URL templates of this ped */
  templates?: ThumbnailSettings;
  /** Feature clothingNames: the game's names of a range of drawables */
  names?: (request: {
    kind: ThumbnailSlotKind;
    id: number;
    from: number;
    to: number;
  }) => Promise<{ names?: ClothingName[] }>;
}

/** Drawables per names request: a visible range asks for one page, a name search for every page of the slot */
export const NAMES_PAGE_SIZE = 200;

interface SlotImages {
  /** Drawables of the slot (API); undefined until a page answered */
  count?: number;
  pages: Set<number>;
  entries: Map<number, ThumbnailEntry>;
  prices: Map<number, number>;
  /** Colours staff gave pieces, over the measured ones */
  marked: Map<number, string>;
  namePages: Set<number>;
  names: Map<number, string>;
}

/**
 * Clothing images for the grids: NUI API 2 pages loaded lazily per visible range, single texture images on demand, or
 * the 6.x URL templates. A URL that failed to load is remembered so the tile shows its number instead (missing images
 * are normal). Subscribe to re-render when pages arrive.
 */
export class ThumbnailStore {
  private slots = new Map<string, SlotImages>();
  private textures = new Map<string, string | null>();
  private failedUrls = new Set<string>();
  private listeners = new Set<() => void>();
  private version = 0;

  /** @param model ped model the images belong to (another model needs another store) */
  constructor(
    private readonly source: ThumbnailSource,
    readonly model: string,
  ) {}

  get enabled(): boolean {
    return (!!this.source.page && !!this.source.pageImages) || !!this.source.templates;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = (): number => this.version;

  private changed(): void {
    this.version++;
    for (const listener of this.listeners) listener();
  }

  private slot({ kind, id }: ImageRef): SlotImages {
    const key = `${kind}:${id}`;
    let images = this.slots.get(key);
    if (!images) {
      images = {
        pages: new Set(),
        entries: new Map(),
        prices: new Map(),
        marked: new Map(),
        namePages: new Set(),
        names: new Map(),
      };
      this.slots.set(key, images);
    }
    return images;
  }

  /** Loads the API pages (images, prices) covering drawables `from`..`to` of a slot that are not loaded yet */
  ensureRange(slot: ImageRef, from: number, to: number): void {
    const fetchPage = this.source.page;
    if (!fetchPage) return;
    const images = this.slot(slot);
    for (const page of pagesFor(from, to)) {
      if (images.pages.has(page)) continue;
      images.pages.add(page);
      const start = page * THUMBNAIL_PAGE_SIZE;
      fetchPage({ kind: slot.kind, id: slot.id, from: start, to: start + THUMBNAIL_PAGE_SIZE - 1 })
        .then(result => {
          images.count = result.count;
          for (const entry of result.entries ?? []) images.entries.set(entry.drawable, entry);
          for (const { drawable, price } of result.prices ?? []) images.prices.set(drawable, price);
          images.marked = new Map(result.marked?.map(({ drawable, colour }) => [drawable, colour]));
          this.changed();
        })
        .catch(error => {
          // Ask again the next time the range shows
          images.pages.delete(page);
          console.error(error);
        });
    }
  }

  /** Whether pieces can have game names (feature clothingNames) */
  get named(): boolean {
    return !!this.source.names;
  }

  /** Loads the game names of drawables `from`..`to` of a slot that are not loaded yet (hair has none) */
  ensureNames(slot: ImageRef, from: number, to: number): void {
    const fetchNames = this.source.names;
    if (!fetchNames || slot.kind === 'overlay' || (slot.kind === 'component' && slot.id === 2)) return;
    const images = this.slot(slot);
    for (const page of pagesFor(from, to, NAMES_PAGE_SIZE)) {
      if (images.namePages.has(page)) continue;
      images.namePages.add(page);
      const start = page * NAMES_PAGE_SIZE;
      fetchNames({ kind: slot.kind, id: slot.id, from: start, to: start + NAMES_PAGE_SIZE - 1 })
        .then(result => {
          for (const { drawable, name } of result.names ?? []) images.names.set(drawable, name);
          if ((result.names ?? []).length > 0) this.changed();
        })
        .catch(error => {
          images.namePages.delete(page);
          console.error(error);
        });
    }
  }

  /** Staff changed the name or price of a piece: asks for its page again, what shows stays until the answer */
  refresh(slot: ImageRef, drawable: number): void {
    const images = this.slot(slot);
    images.names.delete(drawable);
    images.pages.delete(Math.floor(drawable / THUMBNAIL_PAGE_SIZE));
    images.namePages.delete(Math.floor(drawable / NAMES_PAGE_SIZE));
    this.ensureRange(slot, drawable, drawable);
    this.ensureNames(slot, drawable, drawable);
    this.changed();
  }

  /** The game's name of a piece; undefined: not loaded or an add-on piece (show its number) */
  name(slot: ImageRef, drawable: number): string | undefined {
    return this.slots.get(`${slot.kind}:${slot.id}`)?.names.get(drawable);
  }

  /** Image of a drawable (and texture); undefined: show the number */
  url(slot: ImageRef, drawable: number, texture = 0): string | undefined {
    if (drawable < 0) return undefined;
    const templates = this.source.templates;
    let url: string | undefined;
    if (this.source.page && this.source.pageImages) {
      const entry = this.slots.get(`${slot.kind}:${slot.id}`)?.entries.get(drawable);
      url =
        entry && texture > 0 && entry.textures.includes(texture)
          ? this.textureUrl(slot, drawable, texture)
          : entry?.url;
    } else if (templates && slot.kind !== 'overlay') {
      url = thumbnailUrl(templates, slot.kind, slot.id, drawable, texture);
    }
    return url && !this.failedUrls.has(url) ? url : undefined;
  }

  /** Server price of a new piece (texture 0) from the pages; undefined: not loaded or the store does not price per piece */
  price(slot: ImageRef, drawable: number): number | undefined {
    return this.slots.get(`${slot.kind}:${slot.id}`)?.prices.get(drawable);
  }

  /** Main colours of a drawable by texture, where the capture measured them */
  colours(slot: ImageRef, drawable: number): Readonly<Record<string, string>> | undefined {
    const images = this.slots.get(`${slot.kind}:${slot.id}`);
    const marked = images?.marked.get(drawable);
    return marked ? { 0: marked } : images?.entries.get(drawable)?.colours;
  }

  /** Whether any loaded drawable of the slot has a measured colour (else there is nothing to filter by) */
  hasColours(slot: ImageRef): boolean {
    const images = this.slots.get(`${slot.kind}:${slot.id}`);
    if (images?.marked.size) return true;
    for (const entry of images?.entries.values() ?? []) if (entry.colours) return true;
    return false;
  }

  /** Whether a texture has an image of its own (else it shows texture 0's) */
  hasTextureImage(slot: ImageRef, drawable: number, texture: number): boolean {
    if (!this.source.pageImages && this.source.templates) return this.source.templates.perTexture;
    return !!this.slots.get(`${slot.kind}:${slot.id}`)?.entries.get(drawable)?.textures.includes(texture);
  }

  private textureUrl(slot: ImageRef, drawable: number, texture: number): string | undefined {
    const key = `${slot.kind}:${slot.id}:${drawable}:${texture}`;
    if (this.textures.has(key)) return this.textures.get(key) ?? undefined;
    const fetchOne = this.source.one;
    if (!fetchOne) return undefined;
    this.textures.set(key, null);
    fetchOne({ kind: slot.kind, id: slot.id, drawable, texture })
      .then(result => {
        if (result.url) {
          this.textures.set(key, result.url);
          this.changed();
        }
      })
      .catch(error => {
        this.textures.delete(key);
        console.error(error);
      });
    return undefined;
  }

  /** An image failed to load: the tile falls back to its number */
  markFailed(url: string): void {
    if (this.failedUrls.has(url)) return;
    this.failedUrls.add(url);
    this.changed();
  }
}

/** Warms the image cache (appearance_get_thumbnail_preload answers); failures are fine */
export function warmImages(urls: readonly string[]): void {
  for (const url of urls) {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
  }
}
