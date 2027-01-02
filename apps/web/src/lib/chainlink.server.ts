import {
  bscTestnetDeployment,
  encodePriceUpdate,
  priceBatchTypes,
  priceDomain,
  type SignedEntry,
} from "@tintswap/contracts";
import { createPublicClient, fallback, type Hex, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bsc } from "viem/chains";
import { appChain } from "@/config/chain";
import { bscMainnetRpcUrls, priceSignerKey } from "@/config/server-env";
import { type SignedFeed, signedFeeds } from "@/config/tokens";
import { isMarketOpen } from "./market-hours";

export interface FeedPrice {
  price: string;
  confidence: string;
  publishTime: number;
  sourceTime: number;
  marketOpen: boolean;
}

export interface PriceSnapshot {
  prices: Record<string, FeedPrice>;
  updates: Hex[];
}

export interface Round {
  answer: bigint;
  updatedAt: bigint;
}

export class SignerMissingError extends Error {
  constructor() {
    super("PRICE_SIGNER_PRIVATE_KEY is not set, so no signed prices can be sent.");
  }
}

const aggregatorAbi = parseAbi([
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
]);

const MAX_INT64 = 2n ** 63n - 1n;
const BPS = 10_000n;
const RPC_TIMEOUT_MS = 4_000;
const ROUND_REUSE_MS = 2_000;

export async function readRounds(
  feeds: readonly SignedFeed[],
  urls: readonly string[] = bscMainnetRpcUrls()
): Promise<(Round | null)[]> {
  const client = createPublicClient({
    chain: bsc,
    transport: fallback(urls.map((url) => http(url, { timeout: RPC_TIMEOUT_MS, retryCount: 0 }))),
  });
  const results = await client.multicall({
    contracts: feeds.map((feed) => ({
      address: feed.chainlink,
      abi: aggregatorAbi,
      functionName: "latestRoundData",
    })),
    allowFailure: true,
  });
  const [first] = results;
  if (first && results.every((result) => result.status === "failure")) {
    throw first.status === "failure" ? first.error : new Error("No price feed answered.");
  }
  return results.map((result) =>
    result.status === "success" ? { answer: result.result[1], updatedAt: result.result[3] } : null
  );
}

function confidenceOf(price: bigint, feed: SignedFeed): bigint {
  return (price * BigInt(feed.spreadBps)) / BPS;
}

export function toFeedPrices(
  feeds: readonly SignedFeed[],
  rounds: readonly (Round | null)[],
  nowSeconds: number
): Record<string, FeedPrice> {
  const now = BigInt(nowSeconds);
  const at = new Date(nowSeconds * 1000);
  const prices: Record<string, FeedPrice> = {};
  feeds.forEach((feed, index) => {
    const round = rounds[index];
    if (!round || round.answer <= 0n || round.answer > MAX_INT64) return;
    if (round.updatedAt > now || now - round.updatedAt > BigInt(feed.maxSourceAge)) return;
    prices[String(feed.feedId)] = {
      price: round.answer.toString(),
      confidence: confidenceOf(round.answer, feed).toString(),
      publishTime: nowSeconds,
      sourceTime: Number(round.updatedAt),
      marketOpen: isMarketOpen(feed.market, at),
    };
  });
  return prices;
}

export async function signBatch(
  key: Hex,
  publishTime: bigint,
  entries: readonly SignedEntry[]
): Promise<Hex> {
  const signature = await privateKeyToAccount(key).signTypedData({
    domain: priceDomain(appChain.id, bscTestnetDeployment.prices),
    types: priceBatchTypes,
    primaryType: "PriceBatch",
    message: { publishTime, entries },
  });
  return encodePriceUpdate(publishTime, entries, signature);
}

let lastRounds: { at: number; rounds: Promise<(Round | null)[]> } | null = null;
let signedThisSecond: { second: number; batches: Map<string, Promise<Hex>> } = {
  second: 0,
  batches: new Map(),
};

function sharedRounds(): Promise<(Round | null)[]> {
  const now = Date.now();
  if (lastRounds && now >= lastRounds.at && now - lastRounds.at < ROUND_REUSE_MS)
    return lastRounds.rounds;
  const rounds = readRounds(signedFeeds);
  const entry = { at: now, rounds };
  lastRounds = entry;
  rounds.catch(() => {
    if (lastRounds === entry) lastRounds = null;
  });
  return rounds;
}

function sharedSignature(key: Hex, second: number, entries: readonly SignedEntry[]): Promise<Hex> {
  if (signedThisSecond.second !== second) signedThisSecond = { second, batches: new Map() };
  const id = entries.map((entry) => `${entry.feedId}:${entry.price}:${entry.sourceTime}`).join(",");
  const known = signedThisSecond.batches.get(id);
  if (known) return known;
  const batch = signBatch(key, BigInt(second), entries);
  signedThisSecond.batches.set(id, batch);
  return batch;
}

export async function fetchSnapshot(ids: readonly number[] | null): Promise<PriceSnapshot> {
  const key = ids === null ? null : priceSignerKey();
  if (ids !== null && key === null) throw new SignerMissingError();
  const second = Math.floor(Date.now() / 1000);
  const all = toFeedPrices(signedFeeds, await sharedRounds(), second);
  if (ids === null || key === null) return { prices: all, updates: [] };
  const prices: Record<string, FeedPrice> = {};
  const entries: SignedEntry[] = [];
  for (const id of ids) {
    const price = all[String(id)];
    if (!price) continue;
    prices[String(id)] = price;
    if (!price.marketOpen) continue;
    entries.push({ feedId: id, price: BigInt(price.price), sourceTime: BigInt(price.sourceTime) });
  }
  const updates = entries.length === 0 ? [] : [await sharedSignature(key, second, entries)];
  return { prices, updates };
}
