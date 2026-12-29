import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  chartShape,
  chartToken,
  formatChartPrice,
  nearestIndex,
  priceChange,
} from "./chart";

const token = (key: string) => findToken(key);

describe("chartToken", () => {
  it("follows the token being sold, or the one being bought when the sold one is a dollar coin", () => {
    expect(chartToken(token("BTC"), token("USDT"))?.key).toBe("BTC");
    expect(chartToken(token("USDT"), token("XAU"))?.key).toBe("XAU");
    expect(chartToken(token("USDC"), token("USDT"))?.key).toBe("USDC");
    expect(chartToken(token("USDT"), null)?.key).toBe("USDT");
    expect(chartToken(null, null)).toBeNull();
  });
});

describe("chartShape", () => {
  it("spreads points by time across the full width, highest price at the top", () => {
    const shape = chartShape([
      { time: 0, price: 10 },
      { time: 30, price: 20 },
      { time: 120, price: 15 },
    ]);
    expect(shape.xs).toEqual([0, 250, CHART_WIDTH]);
    expect(shape.ys[1]).toBeLessThan(shape.ys[2] ?? 0);
    expect(shape.ys[2]).toBeLessThan(shape.ys[0] ?? 0);
    expect(shape.area.endsWith(`L${CHART_WIDTH} ${CHART_HEIGHT} L0 ${CHART_HEIGHT} Z`)).toBe(true);
  });

  it("draws a flat price through the middle and nothing for no points", () => {
    expect(
      chartShape([
        { time: 0, price: 1 },
        { time: 1, price: 1 },
      ]).ys
    ).toEqual([150, 150]);
    expect(chartShape([]).line).toBe("");
  });
});

describe("chart helpers", () => {
  it("finds the point nearest the pointer", () => {
    expect(nearestIndex([0, 250, 1000], 600)).toBe(1);
    expect(nearestIndex([0, 250, 1000], 900)).toBe(2);
  });

  it("measures the change in both directions", () => {
    expect(priceChange(100, 97)).toEqual({ amount: 3, percent: 3, direction: "down" });
    expect(priceChange(50, 51).direction).toBe("up");
  });

  it("formats prices sensibly whether large or tiny", () => {
    expect(formatChartPrice(48481.941, "$")).toBe("$48,481.94");
    expect(formatChartPrice(0.0471356, "€")).toBe("€0.04714");
  });
});
