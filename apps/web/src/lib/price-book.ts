import { type AppToken, PRICE_DECIMALS } from "@/config/tokens";
import { parseAmount } from "./amount";

const PRICE_MAX_AGE_SECONDS = 60;

export type LivePrices = ReadonlyMap<string, bigint>;

interface SnapshotPrice {
  price: string;
  publishTime: number;
}

function isSnapshotPrice(value: unknown): value is SnapshotPrice {
  return (
    typeof value === "object" &&
    value !== null &&
    "price" in value &&
    typeof value.price === "string" &&
    /^\d+$/.test(value.price) &&
    "publishTime" in value &&
    typeof value.publishTime === "number"
  );
}

export function readLivePrices(body: unknown, nowSeconds: number): LivePrices {
  const prices = new Map<string, bigint>();
  if (typeof body !== "object" || body === null || !("prices" in body)) return prices;
  const entries = body.prices;
  if (typeof entries !== "object" || entries === null) return prices;
  for (const [id, value] of Object.entries(entries)) {
    if (!isSnapshotPrice(value)) continue;
    if (value.publishTime + PRICE_MAX_AGE_SECONDS < nowSeconds) continue;
    prices.set(id.toLowerCase(), BigInt(value.price));
  }
  return prices;
}

export function priceOf(token: AppToken, prices: LivePrices): bigint | null {
  if (token.price.kind === "fixed") return parseAmount(token.price.usd, PRICE_DECIMALS);
  return prices.get(token.price.priceId.toLowerCase()) ?? null;
}

export function usdValue(amount: bigint, decimals: number, price: bigint): bigint {
  return (amount * price) / 10n ** BigInt(decimals);
}
