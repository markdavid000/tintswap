import { bscTestnetDeployment, priceBatchTypes, priceDomain } from "@tintswap/contracts";
import { decodeAbiParameters, type Hex, recoverTypedDataAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signedFeeds } from "@/config/tokens";
import { multicallAnswer, rpcServer } from "./chainlink-rpc.testing";
import {
  SignerMissingError,
  fetchSnapshot,
  readRounds,
  signBatch,
  toFeedPrices,
} from "./chainlink.server";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});

const KEY = "0x3333333333333333333333333333333333333333333333333333333333333333";
const SIGNER = privateKeyToAccount(KEY).address;
const MONDAY = Date.parse("2027-01-04T15:00:00Z") / 1000;
const SATURDAY = Date.parse("2027-01-02T15:00:00Z") / 1000;
const UPDATE_LAYOUT = [
  { type: "uint64" },
  {
    type: "tuple[]",
    components: [
      { name: "feedId", type: "uint32" },
      { name: "price", type: "int64" },
      { name: "sourceTime", type: "uint64" },
    ],
  },
  { type: "bytes" },
] as const;

function feed(feedId: number) {
  const found = signedFeeds.find((entry) => entry.feedId === feedId);
  if (!found) throw new Error(`Feed ${feedId} is missing.`);
  return found;
}

function freshRounds(nowSeconds: number) {
  return signedFeeds.map((entry) => ({
    answer: BigInt(entry.feedId) * 100_000_000n,
    updatedAt: BigInt(nowSeconds - 10),
  }));
}

function decodeUpdate(update: Hex) {
  expect(update.slice(0, 10)).toBe("0x54494e54");
  const [publishTime, entries, signature] = decodeAbiParameters(
    UPDATE_LAYOUT,
    `0x${update.slice(10)}`
  );
  return { publishTime, entries, signature };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("readRounds", () => {
  it("reads every feed in one call and marks a feed that failed", async () => {
    const feeds = [feed(1), feed(2)];
    const server = rpcServer(() =>
      multicallAnswer([{ answer: 4_700_000_000_000n, updatedAt: 100n }, null])
    );
    vi.stubGlobal("fetch", server.fetcher);
    expect(await readRounds(feeds, ["https://one.example"])).toEqual([
      { answer: 4_700_000_000_000n, updatedAt: 100n },
      null,
    ]);
    expect(server.calls).toHaveLength(1);
  });

  it("moves on to the next free node when one fails", async () => {
    const server = rpcServer((url) =>
      url.includes("down") ? 503 : multicallAnswer([{ answer: 5n, updatedAt: 1n }])
    );
    vi.stubGlobal("fetch", server.fetcher);
    expect(await readRounds([feed(1)], ["https://down.example", "https://up.example"])).toEqual([
      { answer: 5n, updatedAt: 1n },
    ]);
    expect(server.calls).toEqual(["https://down.example/", "https://up.example/"]);
  });

  it("fails when every node fails", async () => {
    vi.stubGlobal("fetch", rpcServer(() => 503).fetcher);
    await expect(
      readRounds([feed(1)], ["https://a.example", "https://b.example"])
    ).rejects.toThrow();
  });
});

describe("toFeedPrices", () => {
  it("keeps fresh rounds with the feed's spread and drops bad, future and stale ones", () => {
    const btc = feed(1);
    const eth = feed(2);
    const bnb = feed(15);
    const sol = feed(6);
    const doge = feed(13);
    const prices = toFeedPrices(
      [btc, eth, bnb, sol, doge],
      [
        { answer: 4_700_000_000_000n, updatedAt: BigInt(MONDAY - btc.maxSourceAge) },
        { answer: 0n, updatedAt: BigInt(MONDAY) },
        { answer: 44_700_000_000n, updatedAt: BigInt(MONDAY + 1) },
        { answer: 5_700_000_000n, updatedAt: BigInt(MONDAY - sol.maxSourceAge - 1) },
        null,
      ],
      MONDAY
    );
    expect(prices).toEqual({
      "1": {
        price: "4700000000000",
        confidence: String((4_700_000_000_000n * BigInt(btc.spreadBps)) / 10_000n),
        publishTime: MONDAY,
        sourceTime: MONDAY - btc.maxSourceAge,
        marketOpen: true,
      },
    });
  });

  it("marks stocks, metals and currencies closed at the weekend", () => {
    const tsla = feed(1435);
    const gold = feed(346);
    const euro = feed(327);
    const btc = feed(1);
    const rounds = [tsla, gold, euro, btc].map(() => ({
      answer: 100n,
      updatedAt: BigInt(SATURDAY),
    }));
    const prices = toFeedPrices([tsla, gold, euro, btc], rounds, SATURDAY);
    expect(
      Object.fromEntries(Object.entries(prices).map(([id, price]) => [id, price.marketOpen]))
    ).toEqual({
      "1435": false,
      "346": false,
      "327": false,
      "1": true,
    });
  });
});

describe("signBatch", () => {
  it("signs a batch the price contract can recover to the signer, for this chain and contract only", async () => {
    const entries = [{ feedId: 1, price: 4_700_000_000_000n, sourceTime: 90n }];
    const update = await signBatch(KEY, 100n, entries);
    const decoded = decodeUpdate(update);
    expect(decoded.publishTime).toBe(100n);
    expect(decoded.entries).toEqual(entries);
    const recovered = await recoverTypedDataAddress({
      domain: priceDomain(97, bscTestnetDeployment.prices),
      types: priceBatchTypes,
      primaryType: "PriceBatch",
      message: { publishTime: 100n, entries },
      signature: decoded.signature,
    });
    expect(recovered).toBe(SIGNER);
    const elsewhere = await recoverTypedDataAddress({
      domain: priceDomain(56, bscTestnetDeployment.prices),
      types: priceBatchTypes,
      primaryType: "PriceBatch",
      message: { publishTime: 100n, entries },
      signature: decoded.signature,
    });
    expect(elsewhere).not.toBe(SIGNER);
  });
});

describe("fetchSnapshot", () => {
  let clock = MONDAY * 1000;

  function at(seconds: number) {
    clock = seconds * 1000;
    vi.spyOn(Date, "now").mockImplementation(() => clock);
  }

  it("serves display prices without a signer key and reuses one read for two seconds", async () => {
    at(MONDAY + 1_000);
    const server = rpcServer(() => multicallAnswer(freshRounds(MONDAY + 1_000)));
    vi.stubGlobal("fetch", server.fetcher);
    const first = await fetchSnapshot(null);
    expect(first.updates).toEqual([]);
    expect(Object.keys(first.prices)).toHaveLength(signedFeeds.length);
    clock += 1_500;
    await fetchSnapshot(null);
    expect(server.calls).toHaveLength(1);
    clock += 1_000;
    await fetchSnapshot(null);
    expect(server.calls).toHaveLength(2);
  });

  it("refuses to sign without the key", async () => {
    at(MONDAY + 2_000);
    vi.stubGlobal("fetch", rpcServer(() => multicallAnswer(freshRounds(MONDAY + 2_000))).fetcher);
    await expect(fetchSnapshot([1])).rejects.toBeInstanceOf(SignerMissingError);
  });

  it("signs one batch for the asked feeds whose market is open, stamped with the current second", async () => {
    vi.stubEnv("PRICE_SIGNER_PRIVATE_KEY", KEY);
    const now = SATURDAY + 3_000;
    at(now);
    vi.stubGlobal("fetch", rpcServer(() => multicallAnswer(freshRounds(now))).fetcher);
    const snapshot = await fetchSnapshot([1, 1435]);
    expect(Object.keys(snapshot.prices).sort()).toEqual(["1", "1435"]);
    expect(snapshot.prices["1435"]?.marketOpen).toBe(false);
    expect(snapshot.updates).toHaveLength(1);
    const [update] = snapshot.updates;
    if (!update) throw new Error("No update.");
    const decoded = decodeUpdate(update);
    expect(decoded.publishTime).toBe(BigInt(now));
    expect(decoded.entries).toEqual([
      { feedId: 1, price: 100_000_000n, sourceTime: BigInt(now - 10) },
    ]);
    expect(JSON.stringify(snapshot)).not.toContain(KEY.slice(2));
    const again = await fetchSnapshot([1, 1435]);
    expect(again.updates).toEqual(snapshot.updates);
  });

  it("sends no update when every asked market is closed", async () => {
    vi.stubEnv("PRICE_SIGNER_PRIVATE_KEY", KEY);
    const now = SATURDAY + 4_000;
    at(now);
    vi.stubGlobal("fetch", rpcServer(() => multicallAnswer(freshRounds(now))).fetcher);
    expect((await fetchSnapshot([1435])).updates).toEqual([]);
  });
});
