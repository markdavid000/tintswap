import { describe, expect, it } from "vitest";
import {
  formatAmount,
  formatCompact,
  formatCompactMoney,
  formatMoney,
  isAmountInput,
  parseAmount,
} from "./amount";

describe("amounts", () => {
  it("accepts only digits and one dot while typing", () => {
    expect(isAmountInput("12.5")).toBe(true);
    expect(isAmountInput(".")).toBe(true);
    expect(isAmountInput("1.2.3")).toBe(false);
    expect(isAmountInput("-1")).toBe(false);
    expect(isAmountInput("1e5")).toBe(false);
  });

  it("parses into base units without floating point", () => {
    expect(parseAmount("1.5", 6)).toBe(1_500_000n);
    expect(parseAmount(".25", 6)).toBe(250_000n);
    expect(parseAmount("0.1234567", 6)).toBeNull();
    expect(parseAmount("", 6)).toBeNull();
    expect(parseAmount(".", 6)).toBeNull();
    expect(parseAmount("123456789012", 6)).toBe(123456789012_000000n);
  });

  it("formats base units with grouping and trimmed zeros", () => {
    expect(formatAmount(1_500_000n, 6)).toBe("1.5");
    expect(formatAmount(1_234_567_890_000n, 6)).toBe("1,234,567.89");
    expect(formatAmount(1n, 6, 4)).toBe("0");
    expect(formatAmount(-2_000_000n, 6)).toBe("-2");
    expect(formatAmount(7n, 0)).toBe("7");
  });

  it("formats dollars to the cent, rounding down", () => {
    expect(formatMoney(123_456_789n, 8, "$")).toBe("$1.23");
    expect(formatMoney(9_876_543_210_00000000n, 8, "$")).toBe("$9,876,543,210.00");
    expect(formatMoney(250_000_000n, 8, "€")).toBe("€2.50");
  });

  it("shortens long amounts without scientific notation", () => {
    expect(formatCompact(1_234_567_891n, 3)).toBe("1.23M");
    expect(formatCompact(1_234_500n, 3)).toBe("1.23K");
    expect(formatCompact(123_456n, 4)).toBe("12.35");
    expect(formatCompact(12_345n, 9)).toBe("0.0000123");
    expect(formatCompact(0n, 18)).toBe("0");
    expect(formatCompact(5_000_000n, 6)).toBe("5");
    expect(formatCompact(500_000n, 6)).toBe("0.5");
    expect(formatCompact(1n, 18)).toBe("0.000000000000000001");
    expect(formatCompact(999_999n, 3)).toBe("1K");
    expect(formatCompact(999_995_000n, 3)).toBe("1M");
    expect(formatCompact(2_500_000_000_000n, 3)).toBe("2.5B");
    expect(formatCompact(7_000_000_000_000_000n, 3)).toBe("7T");
    expect(formatCompact(12_345_000_000_000_000_000n, 3)).toBe("12,345T");
    expect(formatCompact(-1_234_500n, 3)).toBe("-1.23K");
    expect(formatCompact(1_000n, 0)).toBe("1K");
    expect(formatCompact(10n ** 30n, 18)).not.toMatch(/e/i);
  });

  it("shortens money and keeps cents for everyday values", () => {
    expect(formatCompactMoney(12_50n, 2, "$")).toBe("$12.50");
    expect(formatCompactMoney(1_234_567_89n, 2, "$")).toBe("$1.23M");
    expect(formatCompactMoney(999_99n, 2, "$")).toBe("$999.99");
    expect(formatCompactMoney(0n, 8, "$")).toBe("$0.00");
    expect(formatCompactMoney(12_345n, 9, "$")).toBe("$0.0000123");
  });

  it("shortens long amounts without losing the leading digits", () => {
    expect(formatCompact(1_234_567_891_000n, 6)).toBe("1.23M");
    expect(formatCompact(12_345n, 9)).toBe("0.0000123");
    expect(formatCompact(12_345_600n, 6)).toBe("12.35");
    expect(formatCompact(999_999_000_000n, 6)).toBe("1M");
    expect(formatCompact(12_500_000_000n, 6)).toBe("12.5K");
    expect(formatCompact(4_200_000_000_000_000_000n, 6)).toBe("4.2T");
    expect(formatCompact(500_000n, 6)).toBe("0.5");
    expect(formatCompact(999_900n, 6)).toBe("1");
    expect(formatCompact(0n, 6)).toBe("0");
    expect(formatCompact(-1_500_000n, 6)).toBe("-1.5");
  });
});
