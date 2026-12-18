// Drawable lists of the thumbnail strip and grid (feature `thumbnails`)

/** Every drawable from min to max the blacklist allows, in order */
export const allowedDrawables = (min: number, max: number, blacklisted: readonly number[] = []): number[] => {
  const blocked = new Set(blacklisted);
  const values: number[] = [];
  for (let drawable = min; drawable <= max; drawable++) {
    if (!blocked.has(drawable)) values.push(drawable);
  }
  return values;
};

/**
 * Up to `size` consecutive values around `current` (centred where possible, never past either end). A current value
 * missing from the list (blacklisted, outside a clothing group) centres on where it would be.
 */
export const windowAround = (values: readonly number[], current: number, size: number): number[] => {
  if (values.length <= size) return [...values];

  let index = values.indexOf(current);
  if (index === -1) {
    index = values.findIndex(value => value > current);
    if (index === -1) index = values.length - 1;
  }

  const start = Math.min(Math.max(index - Math.floor(size / 2), 0), values.length - size);
  return values.slice(start, start + size);
};
