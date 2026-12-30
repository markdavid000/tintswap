import { describe, expect, it } from "vitest";
import { buildSwapRequest } from "./swap-request";

const LOW = "0x1000000000000000000000000000000000000001";
const HIGH = "0xF000000000000000000000000000000000000002";

describe("buildSwapRequest", () => {
  it("puts the lower address first and the sold amount in its slot, with no minimum on it", () => {
    const request = buildSwapRequest({
      sell: LOW,
      buy: HIGH,
      amount: 500n,
      minimum: 41n,
      deadline: 1_800n,
    });
    expect(request).toEqual({
      tokenA: LOW,
      tokenB: HIGH,
      deadline: 1_800n,
      values: [500n, 0n, 0n, 41n],
    });
  });

  it("swaps the slots when the sold token has the higher address, so direction is never a position", () => {
    const request = buildSwapRequest({
      sell: HIGH,
      buy: LOW,
      amount: 500n,
      minimum: 41n,
      deadline: 1_800n,
    });
    expect(request).toEqual({
      tokenA: LOW,
      tokenB: HIGH,
      deadline: 1_800n,
      values: [0n, 500n, 41n, 0n],
    });
  });

  it("compares addresses by value, not by letter case", () => {
    const request = buildSwapRequest({
      sell: "0xabc0000000000000000000000000000000000000",
      buy: "0xABD0000000000000000000000000000000000000",
      amount: 1n,
      minimum: 1n,
      deadline: 1n,
    });
    expect(request.tokenA).toBe("0xabc0000000000000000000000000000000000000");
  });

  it("refuses a swap of a token for itself", () => {
    expect(() =>
      buildSwapRequest({ sell: LOW, buy: LOW, amount: 1n, minimum: 1n, deadline: 1n })
    ).toThrow();
  });
});
