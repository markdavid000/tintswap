import { describe, expect, it } from "vitest";
import { AVATAR_COLORS, AVATAR_SHAPES, avatarSeed } from "./avatar";

const A = "0x300F00000000000000000000000000000000Ac77";
const B = "0x6dd310C3A935BEE0e0666624196026bF8F55AAc5";

describe("avatarSeed", () => {
  it("gives the same avatar for the same address in any letter case", () => {
    expect(avatarSeed(A)).toEqual(avatarSeed(A.toLowerCase()));
  });

  it("stays inside the shape and colour sets and tells addresses apart", () => {
    const seeds = [A, B, "0x0000000000000000000000000000000000000001"].map(avatarSeed);
    for (const seed of seeds) {
      expect(seed.shape).toBeLessThan(AVATAR_SHAPES);
      expect(seed.color).toBeLessThan(AVATAR_COLORS);
    }
    expect(new Set(seeds.map((seed) => `${seed.shape}-${seed.color}`)).size).toBeGreaterThan(1);
  });
});
