import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import { priceOf, readLivePrices, usdValue } from "./price-book";

const TSLA = "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1";

function token(key: string) {
  const found = findToken(key);
  if (!found) throw new Error(`No token ${key}`);
  return found;
}

describe("price book", () => {
  it("keeps prices at most a minute old", () => {
    const prices = readLivePrices(
      {
        prices: {
          [TSLA.toUpperCase().replace("0X", "0x")]: { price: "41234000000", publishTime: 1000 },
          "0xstale": { price: "1", publishTime: 939 },
          "0xbad": { price: "1.5", publishTime: 1000 },
        },
      },
      1000 + 60
    );
    expect([...prices.entries()]).toEqual([[TSLA, 41_234_000_000n]]);
    expect(priceOf(token("TSLA"), prices)).toBe(41_234_000_000n);
    expect(priceOf(token("BTC"), prices)).toBeNull();
  });

  it("prices dollars at exactly one", () => {
    expect(priceOf(token("USDT"), new Map())).toBe(100_000_000n);
  });

  it("ignores an unexpected answer", () => {
    expect(readLivePrices({ error: "x" }, 0).size).toBe(0);
    expect(readLivePrices({ prices: null }, 0).size).toBe(0);
  });

  it("values an amount in dollars", () => {
    expect(usdValue(2_500_000n, 6, 5_000_000_000_000n)).toBe(125_000_00000000n);
  });
});
