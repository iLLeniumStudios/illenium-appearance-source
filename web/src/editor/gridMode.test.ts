import { describe, expect, it } from 'vitest';
import { matchesQuery, resolveGridMode } from './gridMode';

describe('resolveGridMode', () => {
  it('shows numbers when the server has no images, images when it has', () => {
    expect(resolveGridMode(undefined, false)).toBe('numbers');
    expect(resolveGridMode(undefined, true)).toBe('grid');
  });

  it("keeps the player's own choice either way", () => {
    expect(resolveGridMode('grid', false)).toBe('grid');
    expect(resolveGridMode('numbers', true)).toBe('numbers');
  });
});

describe('matchesQuery', () => {
  it('matches numbers by their digits and names by every word, in any order and case', () => {
    expect(matchesQuery(127, undefined, '12')).toBe(true);
    expect(matchesQuery(127, undefined, '#27')).toBe(true);
    expect(matchesQuery(30, 'Black Smooth Fitted', 'fitted black')).toBe(true);
    expect(matchesQuery(30, 'Black Smooth Fitted', 'black hoodie')).toBe(false);
  });

  it('never matches a word against a piece without a name (add-ons)', () => {
    expect(matchesQuery(7, undefined, 'hoodie')).toBe(false);
    expect(matchesQuery(7, undefined, '  ')).toBe(true);
  });
});
