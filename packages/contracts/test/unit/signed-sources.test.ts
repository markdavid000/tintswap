import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAddress } from "viem";
import { OFFICIAL_TOKENS, SIGNED_MAX_AGE, TOKENS } from "../../config/tokens.js";
import {
  type CurrentSource,
  SIGNED_KIND,
  signedSourceChanges,
} from "../../scripts/signed-sources.js";
import { deployPrices, setSigned } from "../helpers.js";
import { connect } from "../fixtures.js";

const ALL = [...TOKENS, ...OFFICIAL_TOKENS];

function token(key: string) {
  const found = ALL.find((entry) => entry.key === key);
  if (!found) throw new Error(`${key} is missing.`);
  return found;
}

void describe("signed price settings", () => {
  void it("give every live token a checksummed Chainlink feed and keep the dollar test tokens and BUSD fixed", () => {
    for (const entry of ALL) {
      if (entry.price.kind === "fixed") continue;
      assert.equal(entry.price.chainlink, getAddress(entry.price.chainlink), entry.key);
      assert.ok(entry.price.spreadBps >= 1 && entry.price.spreadBps <= 100, entry.key);
      assert.ok(entry.price.maxSourceAge >= 1 && entry.price.maxSourceAge <= 172_800, entry.key);
      assert.ok(entry.price.maxMoveBps >= 1 && entry.price.maxMoveBps <= 5000, entry.key);
    }
    for (const key of ["USDT", "USDC", "BSC_BUSD"]) assert.equal(token(key).price.kind, "fixed");
  });

  void it("price VOO from SPY, BTCB from BTC and DAI from its own feed", () => {
    const voo = token("VOO").price;
    const btcb = token("BSC_BTCB").price;
    const btc = token("BTC").price;
    const dai = token("BSC_DAI").price;
    assert.ok(voo.kind === "signed" && btcb.kind === "signed" && btc.kind === "signed");
    assert.ok(dai.kind === "signed");
    assert.equal(voo.chainlink, "0xb24D1DeE5F9a3f761D286B56d2bC44CE1D02DF7e");
    assert.equal(voo.market, "nyse");
    assert.deepEqual(btcb, btc);
    assert.equal(dai.chainlink, "0x132d3C0B1D2cEa0BC552588063bdBb210FDeecfA");
  });

  void it("share settings between tokens that share a feed", () => {
    const byFeed = new Map<number, string>();
    for (const entry of ALL) {
      if (entry.price.kind !== "signed") continue;
      const settings = JSON.stringify(entry.price);
      const seen = byFeed.get(entry.price.feedId);
      if (seen) assert.equal(seen, settings, entry.key);
      byFeed.set(entry.price.feedId, settings);
    }
  });
});

void describe("the signed price migration plan", async () => {
  const env = await connect();
  const { prices } = await deployPrices(env);
  const deployed = {
    BTC: { confidential: "0x00000000000000000000000000000000000000b1" as const },
    USDT: { confidential: "0x00000000000000000000000000000000000000a1" as const },
    TSLA: { confidential: "0x00000000000000000000000000000000000000c1" as const },
  };
  const read = async (address: `0x${string}`): Promise<CurrentSource> => {
    const source = await prices.read.sourceOf([address]);
    const feedId = Number(BigInt(source.feedId));
    return {
      kind: source.kind,
      maxAge: source.maxAge,
      feedId,
      ...(await prices.read.signedFeedOf([feedId])),
    };
  };

  void it("plans every deployed live token, skips fixed and missing ones, and plans nothing once applied", async () => {
    const tokens = [token("BTC"), token("USDT"), token("TSLA"), token("ETH")];
    const first = await signedSourceChanges(tokens, deployed, read);
    assert.deepEqual(
      first.map((change) => [change.key, change.reason]),
      [
        ["BTC", "was not signed"],
        ["TSLA", "was not signed"],
      ]
    );
    for (const change of first) await prices.write.setSignedSource(change.args);
    assert.equal((await prices.read.sourceOf([deployed.BTC.confidential])).kind, SIGNED_KIND);
    assert.equal((await prices.read.sourceOf([deployed.BTC.confidential])).maxAge, SIGNED_MAX_AGE);
    assert.deepEqual(await signedSourceChanges(tokens, deployed, read), []);
    await setSigned(prices, deployed.TSLA.confidential, 1435, { spreadBps: 5 });
    const again = await signedSourceChanges(tokens, deployed, read);
    assert.deepEqual(
      again.map((change) => [change.key, change.reason]),
      [["TSLA", "settings changed"]]
    );
  });
});
