import { describe, expect, it } from "vitest";
import { isConfident, toConfidenceUnits, toPriceUnits } from "./price";

describe("prices", () => {
  it("scales any exponent to 8 decimals like the price contract", () => {
    expect(toPriceUnits(41_234_000n, -5)).toBe(41_234_000_000n);
    expect(toPriceUnits(4_877_153_545_593n, -8)).toBe(4_877_153_545_593n);
    expect(toPriceUnits(3_590_571n, -3)).toBe(359_057_100_000n);
    expect(toPriceUnits(2n, 2)).toBe(20_000_000_000n);
    expect(toPriceUnits(5n, -12)).toBeNull();
    expect(toPriceUnits(0n, -8)).toBeNull();
    expect(toPriceUnits(-1n, -8)).toBeNull();
  });

  it("scales a confidence band to 8 decimals, keeping a band that rounds to zero", () => {
    expect(toConfidenceUnits(8_000n, -5)).toBe(8_000_000n);
    expect(toConfidenceUnits(2n, 2)).toBe(20_000_000_000n);
    expect(toConfidenceUnits(5n, -12)).toBe(0n);
    expect(toConfidenceUnits(0n, -8)).toBe(0n);
    expect(toConfidenceUnits(-1n, -8)).toBeNull();
  });

  it("refuses a price whose band is wider than 1%", () => {
    expect(isConfident(41_234_000n, 412_340n)).toBe(true);
    expect(isConfident(41_234_000n, 412_341n)).toBe(false);
    expect(isConfident(0n, 0n)).toBe(false);
  });
});
