// Blacklists (Config.Blacklist, Config.Whitelist and the store's lists, folded together by Lua) as the default UI applies them:
// stepping skips blacklisted values, grids leave them out, and a texture the new drawable blacklists is replaced.
import type { BlacklistSettings } from '@illenium-appearance/contract';

interface Range {
  min: number;
  max: number;
}

/** Allowed values of a range, in order */
export function allowedValues({ min, max }: Range, blacklisted: number[] = []): number[] {
  const values: number[] = [];
  for (let value = min; value <= max; value++) {
    if (!blacklisted.includes(value)) values.push(value);
  }
  return values;
}

/**
 * Next allowed value from `current` in `direction` (+1 / -1), wrapping around the range like the default UI's steppers.
 * Undefined when no other allowed value exists.
 */
export function stepAllowed(current: number, direction: number, { min, max }: Range, blacklisted: number[] = []): number | undefined {
  const size = max - min + 1;
  if (size <= 0) return undefined;

  let value = current;
  for (let step = 0; step < size; step++) {
    value += direction;
    if (value < min) value = max;
    else if (value > max) value = min;
    if (value === current) return undefined;
    if (!blacklisted.includes(value)) return value;
  }
  return undefined;
}

/** A typed value clamped to the range and moved off the blacklist (towards the previous value's side); undefined when none is allowed */
export function allowedInput(value: number, previous: number, range: Range, blacklisted: number[] = []): number | undefined {
  const clamped = Math.min(range.max, Math.max(range.min, Math.round(value)));
  if (!blacklisted.includes(clamped)) return clamped;
  return stepAllowed(clamped, clamped > previous ? 1 : -1, range, blacklisted);
}

/** Texture blacklists depend on the drawable: the first allowed texture when the current one is blacklisted */
export function allowedTexture(texture: number, settings: { texture: Range; blacklist: BlacklistSettings }): number {
  const { textures } = settings.blacklist;
  if (!textures.includes(texture)) return texture;

  // Props report texture.min = -1 (no prop); never pick that as a replacement texture
  for (let allowed = Math.max(settings.texture.min, 0); allowed <= settings.texture.max; allowed++) {
    if (!textures.includes(allowed)) return allowed;
  }
  return texture;
}
