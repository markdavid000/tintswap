import { describe, expect, it, vi } from "vitest";
import { BNB_POOL_ADDRESS } from "./bnb-chain-deployment.testing";
import { OFFICIAL_FAUCET_URL } from "./chain";
import { SWAP_POOLS, appTokens, faucetHref, findToken, listedTokens, signedFeeds } from "./tokens";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("./bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});

describe("BNB Chain tokens", () => {
  const official = appTokens.filter((token) => token.pool === "bnb-chain");

  it("adds the seven official tokens under BNB Chain names, kept apart from TintSwap's", () => {
    expect(official.map((token) => token.name)).toEqual([
      "BNB Chain USDT",
      "BNB Chain USDC",
      "BNB Chain BTCB",
      "BNB Chain ETH",
      "BNB Chain DAI",
      "BNB Chain BUSD",
      "BNB Chain XRP",
    ]);
    expect(findToken("BSC_USDT")).toMatchObject({
      symbol: "USDT",
      publicSymbol: "USDT",
      hiddenSymbol: "cUSDT",
      decimals: 6,
      publicDecimals: 18,
      drop: null,
    });
    expect(findToken("USDT")).toMatchObject({ name: "USDT", pool: "tintswap" });
  });

  it("gives every one its official logo", () => {
    expect(Object.fromEntries(official.map((token) => [token.key, token.icon]))).toEqual({
      BSC_USDT: "/tokens/usdt.svg",
      BSC_USDC: "/tokens/usdc.svg",
      BSC_BTCB: "/tokens/btc.svg",
      BSC_ETH: "/tokens/eth.svg",
      BSC_DAI: "/tokens/dai.png",
      BSC_BUSD: "/tokens/busd.png",
      BSC_XRP: "/tokens/xrp.svg",
    });
  });

  it("swaps them in their own pool, each with a per swap limit", () => {
    expect(SWAP_POOLS["bnb-chain"]).toBe(BNB_POOL_ADDRESS);
    expect(findToken("BSC_USDT")?.maxSwap).toBe(20_000_000n);
    expect(findToken("BSC_BTCB")?.maxSwap).toBe(200n);
    expect(official.every((token) => token.maxSwap !== null)).toBe(true);
    expect(findToken("BTC")?.maxSwap).toBeNull();
  });

  it("points to the BNB Chain faucet for them and to ours for TintSwap tokens", () => {
    const usdt = findToken("USDT");
    const cusdt = findToken("BSC_USDT");
    if (!usdt || !cusdt) throw new Error("Tokens are missing.");
    expect(faucetHref(cusdt)).toBe(OFFICIAL_FAUCET_URL);
    expect(faucetHref(usdt)).toBe("/faucet");
  });

  it("charts every one with a live feed, leaving out only BUSD", () => {
    expect(official.filter((token) => !token.chartSymbol).map((token) => token.key)).toEqual([
      "BSC_BUSD",
    ]);
    expect(findToken("BSC_BUSD")?.price).toEqual({ kind: "fixed", usd: "1" });
  });

  it("names each live price feed once, even when two tokens share it", () => {
    const btc = findToken("BTC");
    const btcb = findToken("BSC_BTCB");
    if (btc?.price.kind !== "signed" || btcb?.price.kind !== "signed")
      throw new Error("Feeds missing.");
    const shared = btc.price.feedId;
    expect(btcb.price.feedId).toBe(shared);
    expect(signedFeeds.filter((feed) => feed.feedId === shared)).toHaveLength(1);
    expect(new Set(signedFeeds.map((feed) => feed.feedId)).size).toBe(signedFeeds.length);
  });

  it("lists only the official tokens the BNB Chain faucet actually hands out", () => {
    expect(official.filter((token) => !token.supplied).map((token) => token.key)).toEqual([
      "BSC_BUSD",
      "BSC_XRP",
    ]);
    expect(
      listedTokens.filter((token) => token.pool === "bnb-chain").map((token) => token.key)
    ).toEqual(["BSC_USDT", "BSC_USDC", "BSC_BTCB", "BSC_ETH", "BSC_DAI"]);
    expect(listedTokens.filter((token) => token.pool === "tintswap")).toEqual(
      appTokens.filter((token) => token.pool === "tintswap")
    );
  });
});
