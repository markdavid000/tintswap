import type { ChartRange } from "@/config/chart";
import { PYTH_HISTORY_URL, pythApiKey } from "@/config/server-env";

function numbers(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  return value.every((item) => typeof item === "number" && Number.isFinite(item)) ? value : null;
}

export function readBars(body: unknown): [number, number][] {
  if (typeof body !== "object" || body === null || !("s" in body)) {
    throw new Error("The price history answer was not understood.");
  }
  if (body.s === "no_data") return [];
  const times = "t" in body ? numbers(body.t) : null;
  const closes = "c" in body ? numbers(body.c) : null;
  if (body.s !== "ok" || !times || !closes || times.length !== closes.length) {
    throw new Error("The price history answer was not understood.");
  }
  return times.flatMap((time, index) => {
    const close = closes[index];
    return close !== undefined && close > 0 ? [[time, close] as [number, number]] : [];
  });
}

export function historyUrl(symbol: string, range: ChartRange, nowSeconds: number): string {
  const to = Math.floor(nowSeconds / range.cacheSeconds) * range.cacheSeconds;
  const query = new URLSearchParams({
    symbol,
    resolution: range.resolution,
    from: String(to - range.seconds),
    to: String(to),
  });
  return `${PYTH_HISTORY_URL}?${query}`;
}

export async function fetchHistory(
  symbol: string,
  range: ChartRange,
  nowSeconds: number
): Promise<[number, number][]> {
  const response = await fetch(historyUrl(symbol, range, nowSeconds), {
    headers: { Authorization: `Bearer ${pythApiKey()}` },
    cache: "force-cache",
    next: { revalidate: range.cacheSeconds },
  });
  if (!response.ok) throw new Error(`The price history service answered ${response.status}.`);
  return readBars(await response.json());
}
