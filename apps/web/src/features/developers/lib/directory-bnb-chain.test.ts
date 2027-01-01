import { OFFICIAL_TOKENS, bscTestnetDeployment } from "@tintswap/contracts";
import { describe, expect, it, vi } from "vitest";
import { BNB_POOL_ADDRESS } from "@/config/bnb-chain-deployment.testing";
import { developersCopy } from "../copy";
import { contractEntries, tokenEntries } from "./directory";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});

describe("developer directory with the BNB Chain pool deployed", () => {
  it("lists the BNB Chain pool right after TintSwap's own", () => {
    expect(contractEntries().map((entry) => [entry.name, entry.address])).toEqual([
      ["TintSwapPool", bscTestnetDeployment.pool],
      [developersCopy.contracts.bnbPool.name, BNB_POOL_ADDRESS],
      ["TintPrices", bscTestnetDeployment.prices],
      ["TintFaucet", bscTestnetDeployment.faucet],
      ["BnbShield", bscTestnetDeployment.bnbShield],
    ]);
  });

  it("keeps the official tokens apart from TintSwap's, those with no supply included", () => {
    const official = tokenEntries("bnb-chain");
    expect(official.map((entry) => entry.token.key)).toEqual(
      OFFICIAL_TOKENS.map((token) => token.key)
    );
    expect(
      official.filter((entry) => !entry.token.supplied).map((entry) => entry.token.key)
    ).toEqual(["BSC_BUSD", "BSC_XRP"]);
    expect(tokenEntries("tintswap").some((entry) => entry.token.pool === "bnb-chain")).toBe(false);
    const busd = official.find((entry) => entry.token.key === "BSC_BUSD");
    expect(busd?.price).toBe(developersCopy.fixedPrice("1"));
  });
});
