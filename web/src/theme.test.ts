import { expect, it } from 'vitest';
import type { Theme } from '@illenium-appearance/contract';
import { resolveTheme } from './theme';

const configuration = (scale?: number) => ({
  currentTheme: 'illume',
  themes: [{ id: 'illume', illume: { scale } } as Theme],
});

it('the size for this player wins over the theme, which counts on older resources', () => {
  expect(resolveTheme({ ...configuration(0.9), scale: 0.7 }).scale).toBe(0.7);
  expect(resolveTheme(configuration(0.9)).scale).toBe(0.9);
  expect(resolveTheme(configuration()).scale).toBe(1);
  expect(resolveTheme(undefined).scale).toBe(1);
});
