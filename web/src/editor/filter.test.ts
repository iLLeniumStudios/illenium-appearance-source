import { describe, expect, it } from 'vitest';
import { MAIN_COLOURS, nearestColour } from './colours';
import { filterPieces, NO_FILTER, type PieceFacts } from './filter';

const facts: PieceFacts = {
  favourites: new Set([2, 12]),
  owned: new Set([1, 2]),
  groups: [{ id: 7, drawables: [2, 3] }],
  name: value => (value === 3 ? 'Black Leather Jacket' : undefined),
  colours: value => (value === 12 ? { 0: '#ffffff', 3: '#b03038' } : undefined),
};
const values = [0, 1, 2, 3, 12];

describe('filterPieces', () => {
  it('keeps the list itself while nothing is filtered, so the tape stays where it is', () => {
    expect(filterPieces(values, NO_FILTER, facts)).toBe(values);
  });

  it('combines favourites, owned, groups and search', () => {
    expect(filterPieces(values, { ...NO_FILTER, favourites: true }, facts)).toEqual([2, 12]);
    expect(filterPieces(values, { ...NO_FILTER, favourites: true, owned: true }, facts)).toEqual([2]);
    expect(filterPieces(values, { ...NO_FILTER, group: 7, query: 'jacket black' }, facts)).toEqual([3]);
  });

  it('finds a piece by any of its colours', () => {
    expect(filterPieces(values, { ...NO_FILTER, colour: nearestColour('#c03a40') }, facts)).toEqual([12]);
  });
});

describe('nearestColour', () => {
  it('maps each filter colour to itself', () => {
    expect(MAIN_COLOURS.map(nearestColour)).toEqual([...MAIN_COLOURS]);
  });
});
