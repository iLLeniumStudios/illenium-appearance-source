import type { StudioGender, StudioPiece, StudioReviewItem, StudioStep } from '@illenium-appearance/contract';
import type { SelectOption } from '@illume';
import { S } from './strings';

/** The order a run goes through its steps (client/thumbstudio.lua startRun) */
export const STEP_ORDER: readonly StudioStep[] = ['thumbnails', 'arms', 'gloves', 'layering'];

const SLOT_NAMES: Record<string, string> = {
  'component:1': 'masks',
  'component:2': 'hair',
  'component:3': 'arms / gloves',
  'component:4': 'legs',
  'component:5': 'bags',
  'component:6': 'shoes',
  'component:7': 'chains',
  'component:8': 'undershirts',
  'component:9': 'armour',
  'component:10': 'decals',
  'component:11': 'tops',
  'prop:0': 'hats',
  'prop:1': 'glasses',
  'prop:2': 'ears',
  'prop:6': 'watches',
  'prop:7': 'bracelets',
  'overlay:1': 'beards',
  'overlay:2': 'eyebrows',
  'overlay:4': 'makeup',
  'overlay:5': 'blush',
  'overlay:8': 'lipstick',
  'overlay:10': 'chest hair',
};

/** Scopes of a run (server/thumbnails.lua parseScope) */
export const SCOPES: SelectOption<string>[] = [
  { value: 'missing', label: S.scopes.missing },
  { value: 'all', label: S.scopes.all },
  ...Object.entries(SLOT_NAMES).map(([slot, name]) => ({ value: slot, label: `${slot} (${name})` })),
];

/** Where a review item's image loads from: its published URL when there is one, else the resource's copy */
export function reviewImageUrl(
  item: Pick<StudioReviewItem, 'image' | 'imageUrl'>,
  resource: string,
): string | undefined {
  if (item.imageUrl) return item.imageUrl;
  return item.image ? `https://cfx-nui-${resource}/${item.image}` : undefined;
}

/** One line naming a review item */
export function describeItem(item: StudioReviewItem): string {
  switch (item.type) {
    case 'arms':
      return `${S.kinds.arms}: top ${item.top} → arms ${item.drawable}_${item.texture}`;
    case 'glove':
      return `${S.kinds.glove}: arms ${item.drawable}${item.shape === null ? '' : ` (shape ${item.shape})`}${item.reason ? ` · ${item.reason}` : ''}`;
    case 'family':
      return `${S.kinds.family}: undershirt ${item.drawable} → ${item.families[item.family - 1] ?? item.family}`;
    case 'layering':
      return `${S.kinds.layering}: top ${item.top} ${item.mode}${item.clipsWith && item.clipsWith.length > 0 ? ` · clips ${item.clipsWith.join(', ')}` : ''}`;
    case 'piece':
      return `${S.kinds.piece}: ${item.kind}:${item.id} ${item.drawable}_${item.texture} (${item.reason})`;
  }
}

const PIECE_LINE = /^(male|female) (component|prop|overlay) (\d+)\/(\d+)_(\d+)\b/;

/** The pieces of a run summary's lines ("<gender> <kind> <id>/<drawable>_<texture> <reason>"), for capturing them again */
export function parsePieces(lines: readonly string[]): StudioPiece[] {
  const pieces: StudioPiece[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const match = PIECE_LINE.exec(line);
    if (!match) continue;
    const key = match.slice(1, 6).join(':');
    if (seen.has(key)) continue;
    seen.add(key);
    pieces.push({
      gender: match[1] as StudioGender,
      kind: match[2] as StudioPiece['kind'],
      id: Number(match[3]),
      drawable: Number(match[4]),
      texture: Number(match[5]),
    });
  }
  return pieces;
}
