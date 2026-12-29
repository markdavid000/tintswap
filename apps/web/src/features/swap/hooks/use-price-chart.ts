"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  CHART_OPEN_KEY,
  CHART_RANGES,
  type ChartRange,
  type ChartRangeKey,
  DEFAULT_CHART_RANGE,
  isChartVisibility,
} from "@/config/chart";
import { CURRENCY_SYMBOLS, CURRENCY_TOKEN } from "@/config/currency";
import { type AppToken, PRICE_DECIMALS, findToken } from "@/config/tokens";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { usePreference } from "@/hooks/use-preference";
import { priceOf } from "@/lib/price-book";
import { type PricePoint, readPoints } from "@/lib/price-history";
import {
  type ChartShape,
  type PriceChange,
  chartShape,
  chartToken,
  formatChartPrice,
  formatChartTime,
  priceChange,
} from "../lib/chart";

function historyQuery(token: string, range: ChartRange, enabled: boolean) {
  return queryOptions({
    queryKey: ["history", token, range.key],
    queryFn: async ({ signal }): Promise<PricePoint[]> => {
      const query = new URLSearchParams({ token, range: range.key });
      const response = await fetch(`/api/history?${query}`, { signal });
      if (!response.ok) throw new Error(`Price history answered ${response.status}.`);
      const points = readPoints(await response.json());
      if (!points) throw new Error("Price history was not understood.");
      return points;
    },
    enabled,
    staleTime: range.cacheSeconds * 1000,
    refetchInterval: range.cacheSeconds * 1000,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === token ? previous : undefined,
  });
}

export interface ChartReading {
  price: string;
  change: PriceChange;
  changeAmount: string;
  time: string | null;
}

export type PriceChartData =
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "empty" }
  | {
      status: "ready";
      shape: ChartShape;
      points: readonly PricePoint[];
      active: number | null;
      reading: ChartReading;
      readingAt: (index: number) => ChartReading;
    };

export function usePriceChart(sell: AppToken | null, buy: AppToken | null) {
  const [visibility, setVisibility] = usePreference(CHART_OPEN_KEY, "closed", isChartVisibility);
  const [rangeKey, setRangeKey] = useState<ChartRangeKey>(DEFAULT_CHART_RANGE);
  const [pointer, setPointer] = useState<{ chart: string; index: number } | null>(null);
  const token = chartToken(sell, buy);
  const open = visibility === "open";
  const { currency } = useLocalCurrency();
  const live = useLivePrices();
  const currencyToken = findToken(CURRENCY_TOKEN[currency]);
  const history = useQuery(
    historyQuery(token?.key ?? "", CHART_RANGES[rangeKey], open && token !== null)
  );
  const chartKey = `${token?.key}-${rangeKey}`;

  function rate(): number | null {
    if (!currencyToken) return 1;
    if (live.status !== "ready") return null;
    const price = priceOf(currencyToken, live.prices);
    return price ? Number(price) / 10 ** PRICE_DECIMALS : null;
  }

  function data(): PriceChartData {
    const divisor = rate();
    if (history.isError && !history.data)
      return { status: "failed", retry: () => void history.refetch() };
    if (live.status === "failed" && divisor === null)
      return { status: "failed", retry: live.retry };
    if (!history.data || divisor === null) return { status: "loading" };
    const points = history.data.map((point) => ({
      time: point.time,
      price: point.price / divisor,
    }));
    const first = points[0];
    const last = points.at(-1);
    if (!first || !last) return { status: "empty" };
    const symbol = CURRENCY_SYMBOLS[currency];
    const readingAt = (index: number): ChartReading => {
      const point = points[index] ?? last;
      const change = priceChange(first.price, point.price);
      return {
        price: formatChartPrice(point.price, symbol),
        change,
        changeAmount: formatChartPrice(change.amount, symbol),
        time: index === points.length - 1 ? null : formatChartTime(point.time, rangeKey),
      };
    };
    const active = pointer?.chart === chartKey ? pointer.index : null;
    return {
      status: "ready",
      shape: chartShape(points),
      points,
      active,
      reading: readingAt(active ?? points.length - 1),
      readingAt,
    };
  }

  return {
    open,
    toggle: () => setVisibility(open ? "closed" : "open"),
    token,
    range: rangeKey,
    setRange: setRangeKey,
    point: (index: number | null) => setPointer(index === null ? null : { chart: chartKey, index }),
    data: data(),
  };
}
