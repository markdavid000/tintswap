import { describe, expect, it } from "vitest";
import {
  expectedOut,
  formatPrice,
  hiddenPair,
  invertPrice,
  limitForPair,
  pairPrice,
  priceText,
  rateFromLimit,
  shiftPrice,
  sideAmounts,
} from "./terms";

const LOW = "0x1000000000000000000000000000000000000001";
const HIGH = "0xf000000000000000000000000000000000000002";
const UNIT = 10n ** 12n;

describe("hidden pair terms", () => {
  it("always sends the lower address first and hides which one is sold", () => {
    expect(hiddenPair(LOW, HIGH)).toEqual({ tokenA: LOW, tokenB: HIGH, sellsA: true });
    expect(hiddenPair(HIGH, LOW)).toEqual({ tokenA: LOW, tokenB: HIGH, sellsA: false });
    expect(() => hiddenPair(LOW, LOW)).toThrow();
  });

  it("puts the real amount on the sold side and zero on the other", () => {
    expect(sideAmounts(true, 25n)).toEqual([25n, 0n]);
    expect(sideAmounts(false, 25n)).toEqual([0n, 25n]);
  });

  it("turns the price of the sold token into the price of the first token and back", () => {
    const rate = 95_000n * UNIT;
    expect(limitForPair(true, rate)).toBe(rate);
    expect(limitForPair(false, rate)).toBe(invertPrice(rate));
    expect(rateFromLimit(false, limitForPair(false, 4n * UNIT))).toBe(4n * UNIT);
    expect(invertPrice(0n)).toBe(0n);
  });

  it("works out the pair price, shifts and what you get", () => {
    expect(pairPrice(9_500_000_000_000n, 100_000_000n)).toBe(95_000n * UNIT);
    expect(shiftPrice(100n * UNIT, 5)).toBe(105n * UNIT);
    expect(
      expectedOut({ amount: 50_000_000n, rate: 95_000n * UNIT, sellDecimals: 8, buyDecimals: 6 })
    ).toBe(47_500_000_000n);
    expect(
      expectedOut({ amount: 250_000_000n, rate: UNIT / 100n, sellDecimals: 6, buyDecimals: 8 })
    ).toBe(250_000_000n);
  });

  it("shows prices with a handful of digits", () => {
    expect(formatPrice(95_000n * UNIT)).toBe("95,000");
    expect(formatPrice(1_234_567_000_000n)).toBe("1.23456");
    expect(priceText(95_000_500_000_000_000n)).toBe("95000.5");
    expect(priceText(invertPrice(95_000n * UNIT))).toBe("0.0000105263");
    expect(priceText(0n)).toBe("0");
  });
});
