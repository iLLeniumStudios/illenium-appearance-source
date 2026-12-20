import { describe, expect, it } from 'vitest';
import { jumpTarget, matchesQuery, resolveGridMode } from './gridMode';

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

describe('jumpTarget', () => {
  const values = [-1, 0, 1, 2, 12, 120];

  it('jumps to exactly the typed number, not to one containing it', () => {
    expect(jumpTarget('12', values)).toBe(12);
    expect(jumpTarget('#120', values)).toBe(120);
    expect(jumpTarget('-1', values)).toBe(-1);
  });

  it('refuses numbers that are not in the list and anything that is not a number', () => {
    expect(jumpTarget('11', values)).toBeNull();
    expect(jumpTarget('1a', values)).toBeNull();
    expect(jumpTarget('', values)).toBeNull();
  });
});
