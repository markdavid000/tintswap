import { HERMES_URL, pythApiKey } from "@/config/server-env";
import { isConfident, toPriceUnits } from "./price";

export interface PriceSnapshot {
  prices: Record<string, { price: string; publishTime: number }>;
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

function readUpdates(body: unknown): `0x${string}`[] {
  if (typeof body !== "object" || body === null || !("binary" in body)) return [];
  const binary = body.binary;
  if (typeof binary !== "object" || binary === null || !("data" in binary)) return [];
  const data = binary.data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((item) =>
    typeof item === "string" && /^[0-9a-f]+$/i.test(item) ? [`0x${item}` as const] : []
  );
}

export function readSnapshot(body: unknown): PriceSnapshot {
  const parsed =
    typeof body === "object" && body !== null && "parsed" in body && Array.isArray(body.parsed)
      ? body.parsed.filter(isHermesPrice)
      : [];
  const prices: PriceSnapshot["prices"] = {};
  for (const entry of parsed) {
    const value = BigInt(entry.price.price);
    const units = toPriceUnits(value, entry.price.expo);
    if (units === null || !isConfident(value, BigInt(entry.price.conf))) continue;
    prices[`0x${entry.id.replace(/^0x/, "").toLowerCase()}`] = {
      price: units.toString(),
      publishTime: entry.price.publish_time,
    };
  }
  return { prices, updates: readUpdates(body) };
}

export async function fetchSnapshot(ids: readonly string[]): Promise<PriceSnapshot> {
  const query = new URLSearchParams([
    ["parsed", "true"],
    ["encoding", "hex"],
    ...ids.map((id) => ["ids[]", id] as [string, string]),
  ]);
  const response = await fetch(`${HERMES_URL}/v2/updates/price/latest?${query}`, {
    headers: { Authorization: `Bearer ${pythApiKey()}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`The price service answered ${response.status}.`);
  return readSnapshot(await response.json());
}
