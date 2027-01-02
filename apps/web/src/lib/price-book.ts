import { type AppToken, PRICE_DECIMALS } from "@/config/tokens";
import { parseAmount } from "./amount";

const PRICE_MAX_AGE_SECONDS = 60;

export type LivePrices = ReadonlyMap<string, bigint>;

export interface LiveBook {
  prices: LivePrices;
  confidence: LivePrices;
  closed: ReadonlySet<string>;
}

interface SnapshotPrice {
  price: string;
  confidence: string;
  publishTime: number;
  marketOpen: boolean;
}

function isSnapshotPrice(value: unknown): value is SnapshotPrice {
  return (
    typeof value === "object" &&
    value !== null &&
    "price" in value &&
    typeof value.price === "string" &&
    /^\d+$/.test(value.price) &&
    "confidence" in value &&
    typeof value.confidence === "string" &&
    /^\d+$/.test(value.confidence) &&
    "publishTime" in value &&
    typeof value.publishTime === "number" &&
    "marketOpen" in value &&
    typeof value.marketOpen === "boolean"
  );
}

export function readLiveBook(body: unknown, nowSeconds: number): LiveBook {
  const prices = new Map<string, bigint>();
  const confidence = new Map<string, bigint>();
  const closed = new Set<string>();
  const book = { prices, confidence, closed };
  if (typeof body !== "object" || body === null || !("prices" in body)) return book;
  const entries = body.prices;
  if (typeof entries !== "object" || entries === null) return book;
  for (const [id, value] of Object.entries(entries)) {
    if (!isSnapshotPrice(value)) continue;
    if (!value.marketOpen) {
      closed.add(id);
      continue;
    }
    if (value.publishTime + PRICE_MAX_AGE_SECONDS < nowSeconds) continue;
    prices.set(id, BigInt(value.price));
    confidence.set(id, BigInt(value.confidence));
  }
  return book;
}

export function priceOf(token: AppToken, prices: LivePrices): bigint | null {
  if (token.price.kind === "fixed") return parseAmount(token.price.usd, PRICE_DECIMALS);
  return prices.get(String(token.price.feedId)) ?? null;
}

export function confidenceOf(token: AppToken, confidence: LivePrices): bigint | null {
  if (token.price.kind === "fixed") return 0n;
  return confidence.get(String(token.price.feedId)) ?? null;
}

export function isMarketClosed(token: AppToken, closed: ReadonlySet<string>): boolean {
  return token.price.kind === "signed" && closed.has(String(token.price.feedId));
}

export function usdValue(amount: bigint, decimals: number, price: bigint): bigint {
  return (amount * price) / 10n ** BigInt(decimals);
}
