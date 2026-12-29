import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseUnits } from "viem";
import { USDC_MOCK_MAX_MINT } from "../../config/networks.js";
import { mintChunks } from "../../scripts/mint-chunks.js";
import { connect } from "../fixtures.js";

void describe("seeding Zama's test USDC", async () => {
  const env = await connect();
  const usdc = await env.viem.deployContract("MockOpenMintToken");
  const to = env.owner.account.address;

  void it("refuses a single mint above Zama's limit, like the real token", async () => {
    await env.viem.assertions.revertWithCustomErrorWithArgs(
      usdc.write.mint([to, USDC_MOCK_MAX_MINT + 1n]),
      usdc,
      "MintAmountExceedsMax",
      [USDC_MOCK_MAX_MINT + 1n, USDC_MOCK_MAX_MINT]
    );
  });

  void it("splits a large seed into mints the token accepts", async () => {
    const total = parseUnits("10000000", 6);
    const chunks = mintChunks(total, USDC_MOCK_MAX_MINT);
    assert.equal(chunks.length, 10);
    assert.ok(chunks.every((chunk) => chunk <= USDC_MOCK_MAX_MINT));
    for (const chunk of chunks) await usdc.write.mint([to, chunk]);
    assert.equal(await usdc.read.balanceOf([to]), total);
  });

  void it("keeps the remainder and asks for nothing when there is nothing to mint", () => {
    assert.deepEqual(mintChunks(25n, 10n), [10n, 10n, 5n]);
    assert.deepEqual(mintChunks(0n, 10n), []);
  });
});
