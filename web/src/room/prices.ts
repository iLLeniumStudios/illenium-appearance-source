import type { CartLine } from '@illenium-appearance/contract';
import { formatMoney } from '@illume';
import type { AppLocales } from '../locales/en';
import type { SlotRef } from '../editor/appearance';
import type { ImageRef, ThumbnailStore } from '../editor/thumbnails';

/** The slot's line of the server's quote */
export const lineOf = (lines: readonly CartLine[] | undefined, slot: ImageRef | SlotRef): CartLine | undefined =>
  lines?.find(line => line.kind === slot.kind && line.id === slot.id);

/** Status word of a tried-on piece in the quote, or its price when it is bought */
export const lineText = (line: CartLine, strings: AppLocales['ui']['cart']): string =>
  line.status === 'buy' ? formatMoney(line.price) : strings.statuses[line.status];

interface PriceSource {
  image: ImageRef | undefined;
  store: ThumbnailStore;
  lines: readonly CartLine[] | undefined;
  /** The piece the visit started with costs nothing */
  initial: number;
  owned: ReadonlySet<number> | undefined;
  strings: AppLocales['ui']['cart'];
}

/** What a piece's price tag says: the quote's line for the one on the ped, else the server's price of a new piece */
export function priceText(
  value: number,
  { image, store, lines, initial, owned, strings }: PriceSource,
): string | undefined {
  if (!image || value < 0) return undefined;
  const line = lineOf(lines, image);
  if (line?.drawable === value) return lineText(line, strings);
  if (value === initial || owned?.has(value)) return undefined;
  const price = store.price(image, value);
  return price === undefined ? undefined : price > 0 ? formatMoney(price) : strings.statuses.free;
}
