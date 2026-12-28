import { describe, expect, it } from "vitest";
import { formatAmount, formatMoney, isAmountInput, parseAmount } from "./amount";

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
});
