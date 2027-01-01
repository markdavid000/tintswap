import { describe, expect, it } from "vitest";
import { listedTokens, findToken } from "@/config/tokens";
import { buildHoldings, formatShare } from "./holdings";

function token(key: string) {
  const found = findToken(key);
  if (!found) throw new Error(`No token ${key}`);
  return found;
}

const BTC = token("BTC");
const EUR = token("EUR");
const PRICES = new Map<string, bigint>([
  [BTC.price.kind === "pyth" ? BTC.price.priceId.toLowerCase() : "", 5_000_000_000_000n],
  [EUR.price.kind === "pyth" ? EUR.price.priceId.toLowerCase() : "", 125_000_000n],
]);

function visible(entries: [string, bigint][]) {
  return new Map(entries);
}

describe("buildHoldings", () => {
  it("sorts what you hold by value and gives each its share of the total", () => {
    const result = buildHoldings({
      visible: visible([
        ["USDT", 25_000_000n],
        ["BTC", 1_500n],
      ]),
      hidden: { status: "revealed", amounts: new Map([["USDC", 50_000_000n]]) },
      prices: PRICES,
      currency: "USD",
    });
    expect(result.held.map((row) => row.token.key)).toEqual(["BTC", "USDC", "USDT"]);
    expect(result.total).toBe(150_00000000n);
    const [btc, usdc, usdt] = result.held;
    expect(usdc?.value).toBe(50_00000000n);
    expect(usdc?.share).toBe(3333);
    expect(btc?.value).toBe(75_00000000n);
    expect(btc?.share).toBe(5000);
    expect(usdt?.share).toBe(1666);
    expect(usdt?.hidden).toBe(0n);
  });

  it("collects tokens you don't hold apart", () => {
    const result = buildHoldings({
      visible: visible([["USDT", 1_000_000n]]),
      hidden: { status: "empty" },
      prices: PRICES,
      currency: "USD",
    });
    expect(result.held.map((row) => row.token.key)).toEqual(["USDT"]);
    expect(result.notHeld).toHaveLength(listedTokens.length - 1);
    expect(result.notHeld.every((row) => row.visible === 0n && row.hidden === 0n)).toBe(true);
  });

  it("never guesses a sealed hidden balance", () => {
    const result = buildHoldings({
      visible: visible([["USDT", 10_000_000n]]),
      hidden: { status: "sealed", held: new Set(["USDT", "BTC"]) },
      prices: PRICES,
      currency: "USD",
    });
    expect(result.total).toBe(10_00000000n);
    expect(result.sealedCount).toBe(2);
    const usdt = result.held.find((row) => row.token.key === "USDT");
    const btc = result.held.find((row) => row.token.key === "BTC");
    expect(usdt).toMatchObject({ hidden: null, sealed: true, share: null });
    expect(btc).toMatchObject({ visible: 0n, hidden: null, sealed: true });
    expect(result.notHeld.some((row) => row.token.key === "USDC")).toBe(true);
  });

  it("values everything in euros when euros are chosen", () => {
    const result = buildHoldings({
      visible: visible([["USDT", 25_000_000n]]),
      hidden: { status: "empty" },
      prices: PRICES,
      currency: "EUR",
    });
    expect(result.total).toBe(20_00000000n);
    expect(result.held[0]?.price).toBe(80_000_000n);
  });

  it("leaves a token without a fresh price unvalued and out of the total", () => {
    const result = buildHoldings({
      visible: visible([
        ["USDT", 1_000_000n],
        ["ETH", 1_000_000n],
      ]),
      hidden: { status: "empty" },
      prices: PRICES,
      currency: "USD",
    });
    expect(result.total).toBe(1_00000000n);
    const eth = result.held.find((row) => row.token.key === "ETH");
    expect(eth).toMatchObject({ price: null, value: null, share: null });
    expect(result.held.at(-1)?.token.key).toBe("ETH");
  });

  it("writes a share as a short percentage", () => {
    expect(formatShare(3333)).toBe("33.3%");
    expect(formatShare(6666)).toBe("66.7%");
    expect(formatShare(5000)).toBe("50%");
    expect(formatShare(5)).toBe("<0.1%");
    expect(formatShare(0)).toBe("0%");
    expect(formatShare(10_000)).toBe("100%");
  });
});
