import { describe, expect, it } from 'vitest';
import { timeAgo } from './DraftBanner';
import en from '../locales/en';

const NOW = 1_800_000_000_000;
const seconds = (ago: number) => NOW / 1000 - ago;

describe('timeAgo', () => {
  it('says "just now" under a minute and for a clock slightly ahead of the PC', () => {
    expect(timeAgo(seconds(59), NOW, en.ui.draft)).toBe('just now');
    expect(timeAgo(seconds(-30), NOW, en.ui.draft)).toBe('just now');
  });

  it('counts whole minutes, then whole hours', () => {
    expect(timeAgo(seconds(7 * 60 + 59), NOW, en.ui.draft)).toBe('7 min ago');
    expect(timeAgo(seconds(59 * 60), NOW, en.ui.draft)).toBe('59 min ago');
    expect(timeAgo(seconds(3 * 3600 + 120), NOW, en.ui.draft)).toBe('3 h ago');
  });
});
