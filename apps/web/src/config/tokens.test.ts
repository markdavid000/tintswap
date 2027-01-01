import { describe, expect, it, vi } from "vitest";
import { SWAP_POOLS, appTokens, findToken } from "./tokens";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withoutBnbChainDeployment } = await import("./bnb-chain-deployment.testing");
  return withoutBnbChainDeployment(await importOriginal());
});

describe("tokens", () => {
  it("each have a price chart", () => {
    expect(appTokens.filter((token) => !token.chartSymbol).map((token) => token.key)).toEqual([]);
  });
});

describe("live token addresses", () => {
  it("gives every token its own public and hidden address from the deployment", () => {
    const addresses = appTokens.flatMap((token) => [token.address, token.confidentialAddress]);
    expect(addresses.every((address) => /^0x[0-9a-fA-F]{40}$/.test(address))).toBe(true);
    expect(new Set(addresses.map((address) => address.toLowerCase())).size).toBe(addresses.length);
  });

  it("lists every token in the faucet except BNB, in its public decimals", () => {
    expect(findToken("BNB")?.drop).toBeNull();
    expect(findToken("USDT")?.drop).toBe(1_000_000_000n);
    expect(appTokens.filter((token) => token.drop !== null)).toHaveLength(13);
  });
});

describe("before the BNB Chain tokens are deployed", () => {
  it("leaves them and their pool out", () => {
    expect(appTokens.every((token) => token.pool === "tintswap")).toBe(true);
    expect(SWAP_POOLS["bnb-chain"]).toBeNull();
  });
});
