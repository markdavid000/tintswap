import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import { confidenceOf, priceOf, readLiveBook, usdValue } from "./price-book";

const TSLA = "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1";

function token(key: string) {
  const found = findToken(key);
  if (!found) throw new Error(`No token ${key}`);
  return found;
}

describe("price book", () => {
  it("keeps prices and their confidence at most a minute old", () => {
    const { prices, confidence } = readLiveBook(
      {
        prices: {
          [TSLA.toUpperCase().replace("0X", "0x")]: {
            price: "41234000000",
            confidence: "41234000",
            publishTime: 1000,
          },
          "0xstale": { price: "1", confidence: "0", publishTime: 939 },
          "0xbad": { price: "1.5", confidence: "0", publishTime: 1000 },
          "0xnoband": { price: "1", publishTime: 1000 },
        },
      },
      1000 + 60
    );
    expect([...prices.entries()]).toEqual([[TSLA, 41_234_000_000n]]);
    expect([...confidence.entries()]).toEqual([[TSLA, 41_234_000n]]);
    expect(priceOf(token("TSLA"), prices)).toBe(41_234_000_000n);
    expect(confidenceOf(token("TSLA"), confidence)).toBe(41_234_000n);
    expect(priceOf(token("BTC"), prices)).toBeNull();
    expect(confidenceOf(token("BTC"), confidence)).toBeNull();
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
