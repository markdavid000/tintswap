import { bscTestnetDeployment } from "@tintswap/contracts";
import { describe, expect, it, vi } from "vitest";
import { appTokens, findToken } from "@/config/tokens";
import {
  contractEntries,
  explorerAddressUrl,
  priceLabel,
  snippetAddresses,
  tokenEntries,
} from "./directory";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withoutBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withoutBnbChainDeployment(await importOriginal());
});

describe("developer directory before the BNB Chain pool is deployed", () => {
  it("lists the four contracts from the deployment record", () => {
    expect(contractEntries().map((entry) => [entry.name, entry.address])).toEqual([
      ["TintSwapPool", bscTestnetDeployment.pool],
      ["TintPrices", bscTestnetDeployment.prices],
      ["TintFaucet", bscTestnetDeployment.faucet],
      ["BnbShield", bscTestnetDeployment.bnbShield],
    ]);
  });

  it("gives every token its visible and hidden address", () => {
    const entries = tokenEntries("tintswap");
    expect(entries).toHaveLength(appTokens.length);
    const usdt = entries.find((entry) => entry.token.key === "USDT");
    expect(usdt?.visible).toBe(bscTestnetDeployment.tokens.USDT?.underlying);
    expect(usdt?.hidden).toBe(bscTestnetDeployment.tokens.USDT?.confidential);
  });

  it("names the price source of each token", () => {
    const usdt = findToken("USDT");
    const btc = findToken("BTC");
    const voo = findToken("VOO");
    if (!usdt || !btc || !voo) throw new Error("Tokens missing");
    expect(priceLabel(usdt)).toBe("Fixed $1");
    expect(priceLabel(btc)).toBe("Chainlink BTC / USD");
    expect(priceLabel(voo)).toBe("Chainlink SPY / USD");
  });

  it("links addresses to BscScan testnet", () => {
    expect(explorerAddressUrl(bscTestnetDeployment.pool)).toBe(
      `https://testnet.bscscan.com/address/${bscTestnetDeployment.pool}`
    );
  });

  it("fills the code samples with live addresses", () => {
    expect(snippetAddresses()).toMatchObject({
      pool: bscTestnetDeployment.pool,
      hiddenUsdt: bscTestnetDeployment.tokens.USDT?.confidential,
      hiddenBtc: bscTestnetDeployment.tokens.BTC?.confidential,
    });
  });
});
