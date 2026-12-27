// Texture blacklists depend on the drawable, so a texture forced on drawable change can be blacklisted
export const getAllowedTexture = (
  texture: number,
  settings: { texture: { min: number; max: number }; blacklist: { textures: number[] } },
): number => {
  const { textures } = settings.blacklist;

  if (!textures.includes(texture)) return texture;

  // Props report texture.min = -1 (no prop); never pick that as a replacement texture
  for (let allowed = Math.max(settings.texture.min, 0); allowed <= settings.texture.max; allowed++) {
    if (!textures.includes(allowed)) return allowed;
  }

  return texture;
};
