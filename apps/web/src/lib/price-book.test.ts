import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import { confidenceOf, isMarketClosed, priceOf, readLiveBook, usdValue } from "./price-book";

function token(key: string) {
  const found = findToken(key);
  if (!found) throw new Error(`No token ${key}`);
  return found;
}

const open = (price: string, confidence: string, publishTime: number) => ({
  price,
  confidence,
  publishTime,
  sourceTime: publishTime - 30,
  marketOpen: true,
});

describe("price book", () => {
  it("keeps open-market prices and their confidence at most a minute old", () => {
    const { prices, confidence, closed } = readLiveBook(
      {
        prices: {
          "1": open("5000000000000", "5000000000", 1000),
          "2": open("150000000000", "0", 939),
          "6": { ...open("1.5", "0", 1000) },
          "13": { price: "1", publishTime: 1000, marketOpen: true },
          "1435": { ...open("41234000000", "206170000", 1000), marketOpen: false },
        },
      },
      1000 + 60
    );
    expect([...prices.entries()]).toEqual([["1", 5_000_000_000_000n]]);
    expect([...confidence.entries()]).toEqual([["1", 5_000_000_000n]]);
    expect([...closed]).toEqual(["1435"]);
    expect(priceOf(token("BTC"), prices)).toBe(5_000_000_000_000n);
    expect(priceOf(token("BSC_BTCB"), prices)).toBe(5_000_000_000_000n);
    expect(confidenceOf(token("BTC"), confidence)).toBe(5_000_000_000n);
    expect(priceOf(token("TSLA"), prices)).toBeNull();
    expect(confidenceOf(token("ETH"), confidence)).toBeNull();
    expect(isMarketClosed(token("TSLA"), closed)).toBe(true);
    expect(isMarketClosed(token("ETH"), closed)).toBe(false);
    expect(isMarketClosed(token("USDT"), closed)).toBe(false);
  });

  it("prices dollars at exactly one, with no band", () => {
    expect(priceOf(token("USDT"), new Map())).toBe(100_000_000n);
    expect(confidenceOf(token("USDT"), new Map())).toBe(0n);
  });

  it("ignores an unexpected answer", () => {
    expect(readLiveBook({ error: "x" }, 0).prices.size).toBe(0);
    expect(readLiveBook({ prices: null }, 0).confidence.size).toBe(0);
  });

  it("values an amount in dollars", () => {
    expect(usdValue(2_500_000n, 6, 5_000_000_000_000n)).toBe(125_000_00000000n);
  });
});
