export const AVATAR_SHAPES = 8;
export const AVATAR_COLORS = 8;

export function avatarSeed(address: string) {
  let hash = 0x811c9dc5;
  for (const char of address.toLowerCase()) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return { shape: hash % AVATAR_SHAPES, color: (hash >>> 8) % AVATAR_COLORS };
}
