import { describe, expect, it } from "vitest";
import { parseSharedList, sharedListKey, withAddress, withoutAddress } from "./shared-store";

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const A = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const B = "0x1111111111111111111111111111111111111111";

describe("shared list", () => {
  it("keys the list by owner, lower case", () => {
    expect(sharedListKey(ME)).toBe(`tintswap:sharing:${ME.toLowerCase()}`);
  });

  it("reads only valid addresses and starts empty", () => {
    expect(parseSharedList(null)).toEqual([]);
    expect(parseSharedList(`${A.toLowerCase()},nonsense,${B}`)).toEqual([A, B]);
  });

  it("adds a wallet to the top once and removes it", () => {
    const once = parseSharedList(withAddress([B], A));
    expect(once).toEqual([A, B]);
    expect(parseSharedList(withAddress(once, A.toLowerCase() as `0x${string}`))).toEqual([A, B]);
    expect(parseSharedList(withoutAddress(once, A))).toEqual([B]);
  });
});
