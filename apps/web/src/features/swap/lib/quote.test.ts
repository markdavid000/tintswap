import { describe, expect, it } from "vitest";
import { minimumOut, quoteIn, quoteOut, unitRate, usdValue } from "./quote";

const USD = 100_000_000n;
const BTC = 5_000_000_000_000n;

describe("swap quote", () => {
  it("matches the pool's own sums, fee included", () => {
    expect(quoteOut(5_000_000n, USD, BTC, 30n)).toBe(99n);
    expect(quoteOut(100n, BTC, USD, 30n)).toBe(4_985_000n);
    expect(quoteOut(1_000n, BTC, USD, 30n)).toBe(49_850_000n);
  });

  it("finds the smallest amount that buys at least the target", () => {
    const needed = quoteIn(4_985_000n, BTC, USD, 30n);
    expect(needed).toBe(100n);
    expect(quoteOut(needed, BTC, USD, 30n)).toBeGreaterThanOrEqual(4_985_000n);
    const odd = quoteIn(1n, USD, BTC, 30n);
    expect(quoteOut(odd, USD, BTC, 30n)).toBe(1n);
    expect(quoteOut(odd - 1n, USD, BTC, 30n)).toBe(0n);
  });

  it("applies the slippage limit and values amounts in dollars", () => {
    expect(minimumOut(4_985_000n, 50n)).toBe(4_960_075n);
    expect(usdValue(2_500_000n, 6, BTC)).toBe(125_000_00000000n);
    expect(unitRate(BTC, USD, 6)).toBe(50_000_000_000n);
  });
});
