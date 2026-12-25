import { matchesQuery } from './gridMode';
import { nearestColour } from './colours';

/** What the player narrowed a part's pieces down to */
export interface PieceFilter {
  favourites: boolean;
  owned: boolean;
  /** Config.ClothingGroups id */
  group?: number;
  /** One of MAIN_COLOURS */
  colour?: string;
  query: string;
}

export const NO_FILTER: PieceFilter = { favourites: false, owned: false, query: '' };

export const isFiltered = (filter: PieceFilter): boolean =>
  filter.favourites ||
  filter.owned ||
  filter.group !== undefined ||
  filter.colour !== undefined ||
  filter.query.trim() !== '';

export interface PieceFacts {
  favourites: ReadonlySet<number>;
  owned?: ReadonlySet<number>;
  /** Drawables per group id */
  groups: readonly { id: number; drawables: readonly number[] }[];
  name: (value: number) => string | undefined;
  /** Measured colours by texture */
  colours: (value: number) => Readonly<Record<string, string>> | undefined;
}

/** The pieces a filter leaves, in their order */
export function filterPieces(values: readonly number[], filter: PieceFilter, facts: PieceFacts): readonly number[] {
  if (!isFiltered(filter)) return values;
  const group =
    filter.group === undefined ? undefined : new Set(facts.groups.find(entry => entry.id === filter.group)?.drawables);
  return values.filter(value => {
    if (filter.favourites && !facts.favourites.has(value)) return false;
    if (filter.owned && !facts.owned?.has(value)) return false;
    if (group && !group.has(value)) return false;
    if (filter.colour && !Object.values(facts.colours(value) ?? {}).some(hex => nearestColour(hex) === filter.colour))
      return false;
    return matchesQuery(value, facts.name(value), filter.query);
  });
}
