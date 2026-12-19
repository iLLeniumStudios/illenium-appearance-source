import { describe, expect, it } from 'vitest';
import { gridMove, gridWindow } from './ItemGrid';

// 3 columns, 8 items:
//  0 1 2
//  3 4 5
//  6 7
describe('gridMove', () => {
  it('moves by a row with up and down', () => {
    expect(gridMove('ArrowDown', 1, 8, 3, 2)).toBe(4);
    expect(gridMove('ArrowUp', 4, 8, 3, 2)).toBe(1);
    expect(gridMove('ArrowUp', 1, 8, 3, 2)).toBe(1);
  });

  it('lands on the last item when the row below is shorter', () => {
    expect(gridMove('ArrowDown', 5, 8, 3, 2)).toBe(7);
    expect(gridMove('ArrowDown', 7, 8, 3, 2)).toBe(7);
  });

  it('stops at both ends instead of wrapping', () => {
    expect(gridMove('ArrowLeft', 0, 8, 3, 2)).toBe(0);
    expect(gridMove('ArrowRight', 7, 8, 3, 2)).toBe(7);
    expect(gridMove('PageDown', 2, 8, 3, 2)).toBe(7);
  });

  it('starts at the first item when nothing is selected (a filter hid it)', () => {
    expect(gridMove('ArrowDown', -1, 8, 3, 2)).toBe(0);
    expect(gridMove('End', -1, 8, 3, 2)).toBe(7);
    expect(gridMove('a', -1, 8, 3, 2)).toBeNull();
  });
});

describe('gridWindow', () => {
  it('renders the rows on screen plus two each side', () => {
    expect(gridWindow(1320, 500, 411)).toEqual({ first: 8, last: 15, rows: 137 });
  });

  it('never renders past the last row', () => {
    expect(gridWindow(0, 2000, 7)).toEqual({ first: 0, last: 2, rows: 3 });
  });
});
