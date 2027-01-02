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

const refusedFeeds = new Set<string>();
const REFUSED = new Set([403, 404]);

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

async function fetchEachPrice(ids: readonly string[]): Promise<PriceSnapshot["prices"]> {
  const answers = await Promise.all(
    ids.map(async (id) => ({ id, response: await askHermes([id]) }))
  );
  const prices: PriceSnapshot["prices"] = {};
  for (const { id, response } of answers) {
    if (response.ok) {
      Object.assign(prices, readSnapshot(await response.json()));
    } else if (REFUSED.has(response.status)) {
      refusedFeeds.add(id.toLowerCase());
      console.error(`The price service refused feed ${id} (${response.status}); skipping it.`);
    } else {
      throw new Error(`The price service answered ${response.status}.`);
    }
  }
  return prices;
}

async function fetchPrices(ids: readonly string[]): Promise<PriceSnapshot["prices"]> {
  const wanted = ids.filter((id) => !refusedFeeds.has(id.toLowerCase()));
  if (wanted.length === 0) return {};
  const response = await askHermes(wanted);
  if (response.ok) return readSnapshot(await response.json());
  if (REFUSED.has(response.status) && wanted.length > 1) return fetchEachPrice(wanted);
  throw new Error(`The price service answered ${response.status}.`);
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
