/** The colours pieces are filtered by, dark to light and round the wheel */
export const MAIN_COLOURS = [
  '#24262c',
  '#8b9099',
  '#eceef0',
  '#cbb083',
  '#74492f',
  '#6f2433',
  '#b8333d',
  '#e0903a',
  '#e6c84a',
  '#6d6d40',
  '#2f7350',
  '#4a80c0',
  '#263a66',
  '#6b4a9c',
  '#d98aa8',
] as const;

const channels = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
};

const PALETTE = MAIN_COLOURS.map(channels);

/** The filter colour a measured colour ("#rrggbb") counts as: the nearest by eye (weighted RGB distance) */
export function nearestColour(hex: string): (typeof MAIN_COLOURS)[number] {
  const [r, g, b] = channels(hex);
  let best = 0;
  let least = Infinity;
  PALETTE.forEach(([pr, pg, pb], index) => {
    const mean = (r + pr) / 2;
    const distance = (2 + mean / 256) * (r - pr) ** 2 + 4 * (g - pg) ** 2 + (2 + (255 - mean) / 256) * (b - pb) ** 2;
    if (distance < least) {
      least = distance;
      best = index;
    }
  });
  return MAIN_COLOURS[best];
}
