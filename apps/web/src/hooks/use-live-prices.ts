"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { type LivePrices, readLivePrices } from "@/lib/price-book";

const REFRESH_MS = 5_000;

const livePricesQuery = queryOptions({
  queryKey: ["prices", "live"],
  queryFn: async ({ signal }): Promise<LivePrices> => {
    const response = await fetch("/api/prices", { signal, cache: "no-store" });
    if (!response.ok) throw new Error(`Prices answered ${response.status}.`);
    return readLivePrices(await response.json(), Math.floor(Date.now() / 1000));
  },
  refetchInterval: REFRESH_MS,
  staleTime: REFRESH_MS,
});

export type LivePricesState =
  | { status: "loading" }
  | { status: "ready"; prices: LivePrices }
  | { status: "failed"; retry: () => void };

export function useLivePrices(): LivePricesState {
  const query = useQuery(livePricesQuery);
  if (query.data) return { status: "ready", prices: query.data };
  if (query.isError) return { status: "failed", retry: () => void query.refetch() };
  return { status: "loading" };
}
