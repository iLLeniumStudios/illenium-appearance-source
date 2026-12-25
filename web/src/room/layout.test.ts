import { describe, expect, it } from 'vitest';
import { EDGE, FREE_LEFT, panelHeight, panelWidth } from './layout';

/** A screen in the page's pixels at an interface size */
const stage = (width: number, height: number, scale: number) => {
  const zoom = (height / 1080) * scale;
  return { width: width / zoom, height: height / zoom };
};

describe('the panel on the right', () => {
  it('takes the same share of the screen at every resolution and shrinks with a smaller interface', () => {
    for (const [width, height] of [
      [1920, 1080],
      [2560, 1440],
    ]) {
      const small = stage(width, height, 0.8);
      const usual = stage(width, height, 1);
      expect(panelWidth(small.width, 0.8)).toBeCloseTo(panelWidth(usual.width, 1));
      expect(panelHeight(small.height)).toBe(984);
      expect(panelHeight(usual.height)).toBe(984);
    }
  });

  it('stays on the screen and leaves room for the character with a larger one', () => {
    for (const [width, height] of [
      [1920, 1080],
      [1440, 1080],
    ]) {
      const large = stage(width, height, 1.3);
      expect(panelHeight(large.height)).toBeCloseTo(large.height - 2 * EDGE);
      expect(large.width - EDGE - panelWidth(large.width, 1.3) - FREE_LEFT).toBeGreaterThanOrEqual(200);
    }
  });
});
