import { HERMES_URL, PYTH_PRO_URL, pythApiKey } from "@/config/server-env";
import { appTokens } from "@/config/tokens";
import { isConfident, toConfidenceUnits, toPriceUnits } from "./price";

export interface PriceSnapshot {
  prices: Record<string, { price: string; confidence: string; publishTime: number }>;
  updates: `0x${string}`[];
}

interface HermesPrice {
  id: string;
  price: { price: string; conf: string; expo: number; publish_time: number };
}

function isHermesPrice(value: unknown): value is HermesPrice {
  if (typeof value !== "object" || value === null || !("id" in value) || !("price" in value)) {
    return false;
  }
  const price = value.price;
  return (
    typeof value.id === "string" &&
    typeof price === "object" &&
    price !== null &&
    "price" in price &&
    typeof price.price === "string" &&
    "conf" in price &&
    typeof price.conf === "string" &&
    "expo" in price &&
    typeof price.expo === "number" &&
    "publish_time" in price &&
    typeof price.publish_time === "number"
  );
}

export function readProUpdate(body: unknown): `0x${string}` {
  if (typeof body === "object" && body !== null && "evm" in body) {
    const evm = body.evm;
    if (typeof evm === "object" && evm !== null && "data" in evm && typeof evm.data === "string") {
      const hex = evm.data.replace(/^0x/, "");
      if (/^[0-9a-f]+$/i.test(hex)) return `0x${hex}`;
    }
  }
  throw new Error("The price service sent no update.");
}

export function proFeedIds(ids: readonly string[]): number[] {
  const wanted = new Set(ids.map((id) => id.toLowerCase()));
  return [
    ...new Set(
      appTokens.flatMap((token) =>
        token.price.kind === "pyth" && wanted.has(token.price.priceId.toLowerCase())
          ? [token.price.proId]
          : []
      )
    ),
  ];
}

export function readSnapshot(body: unknown): PriceSnapshot["prices"] {
  const parsed =
    typeof body === "object" && body !== null && "parsed" in body && Array.isArray(body.parsed)
      ? body.parsed.filter(isHermesPrice)
      : [];
  const prices: PriceSnapshot["prices"] = {};
  for (const entry of parsed) {
    const value = BigInt(entry.price.price);
    const conf = BigInt(entry.price.conf);
    const units = toPriceUnits(value, entry.price.expo);
    const confidence = toConfidenceUnits(conf, entry.price.expo);
    if (units === null || confidence === null || !isConfident(value, conf)) continue;
    prices[`0x${entry.id.replace(/^0x/, "").toLowerCase()}`] = {
      price: units.toString(),
      confidence: confidence.toString(),
      publishTime: entry.price.publish_time,
    };
  }
  return prices;
}

const REFUSED = new Set([403, 404]);
const REFUSED_FOR_MS = 10 * 60 * 1000;
const refusedUntil = new Map<string, number>();

function isRefused(id: string) {
  const until = refusedUntil.get(id.toLowerCase());
  return until !== undefined && until > Date.now();
}

async function askHermes(ids: readonly string[]): Promise<Response> {
  const query = new URLSearchParams([
    ["parsed", "true"],
    ...ids.map((id) => ["ids[]", id] as [string, string]),
  ]);
  return fetch(`${HERMES_URL}/v2/updates/price/latest?${query}`, {
    headers: { Authorization: `Bearer ${pythApiKey()}` },
    cache: "no-store",
  });
}

async function fetchNarrowing(ids: readonly string[]): Promise<PriceSnapshot["prices"]> {
  const response = await askHermes(ids);
  if (response.ok) return readSnapshot(await response.json());
  if (!REFUSED.has(response.status)) {
    throw new Error(`The price service answered ${response.status}.`);
  }
  if (ids.length === 1) {
    const [id] = ids;
    refusedUntil.set(id.toLowerCase(), Date.now() + REFUSED_FOR_MS);
    console.error(`The price service refused feed ${id} (${response.status}); skipping it.`);
    return {};
  }
  const middle = Math.ceil(ids.length / 2);
  const first = await fetchNarrowing(ids.slice(0, middle));
  const second = await fetchNarrowing(ids.slice(middle));
  return { ...first, ...second };
}

const SNAPSHOT_REUSE_MS = 5_000;
let lastSnapshot: { key: string; at: number; prices: PriceSnapshot["prices"] } | null = null;

async function fetchPrices(ids: readonly string[]): Promise<PriceSnapshot["prices"]> {
  const wanted = ids.filter((id) => !isRefused(id));
  if (wanted.length === 0) return {};
  const key = wanted
    .map((id) => id.toLowerCase())
    .sort()
    .join(",");
  if (
    lastSnapshot &&
    lastSnapshot.key === key &&
    Date.now() - lastSnapshot.at < SNAPSHOT_REUSE_MS
  ) {
    return lastSnapshot.prices;
  }
  const prices = await fetchNarrowing(wanted);
  lastSnapshot = { key, at: Date.now(), prices };
  return prices;
}

async function fetchUpdate(feeds: readonly number[]): Promise<`0x${string}`> {
  const response = await fetch(PYTH_PRO_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${pythApiKey()}`, "content-type": "application/json" },
    body: JSON.stringify({
      priceFeedIds: feeds,
      properties: ["price", "exponent", "confidence"],
      formats: ["evm"],
      channel: "fixed_rate@200ms",
      jsonBinaryEncoding: "hex",
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`The price update service answered ${response.status}.`);
  return readProUpdate(await response.json());
}

export async function fetchSnapshot(
  ids: readonly string[],
  withUpdate: boolean
): Promise<PriceSnapshot> {
  const feeds = withUpdate ? proFeedIds(ids) : [];
  const [prices, updates] = await Promise.all([
    fetchPrices(ids),
    feeds.length === 0 ? Promise.resolve([]) : fetchUpdate(feeds).then((update) => [update]),
  ]);
  return { prices, updates };
}
