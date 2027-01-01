"use client";

import type { Address } from "viem";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { describeItem, type ItemView } from "../lib/describe";
import { mergeActivity, unknownTokenAddresses } from "../lib/merge";
import { type LocalValue, localValue } from "../lib/value";
import type { ActivityItem } from "../types";
import { useTokenNames } from "./use-token-names";
import { useWalletHistory } from "./use-wallet-history";

export interface ActivityLine {
  item: ActivityItem;
  view: ItemView;
  value: LocalValue | null;
}

export function useActivityLines(address: Address | null) {
  const activity = useRecentActivity(address);
  const history = useWalletHistory(address);
  const records = history.status === "ready" ? history.records : [];
  const names = useTokenNames(unknownTokenAddresses(records));
  const prices = useLivePrices();
  const { currency } = useLocalCurrency();
  const livePrices = prices.status === "ready" ? prices.prices : null;

  const ready = activity.status === "ready" && history.status !== "loading";
  const items = ready && address ? mergeActivity(activity.entries, records, address, names) : [];
  const lines: ActivityLine[] = items.map((item) => {
    const view = describeItem(item);
    const amount = view.amount;
    return {
      item,
      view,
      value:
        amount.kind === "amount"
          ? localValue(amount.amount, amount.decimals, amount.priceToken, livePrices, currency)
          : null,
    };
  });

  return {
    status:
      activity.status === "failed"
        ? ("failed" as const)
        : ready
          ? ("ready" as const)
          : ("loading" as const),
    retry: activity.status === "failed" ? activity.retry : null,
    incomplete: history.status === "unavailable",
    now: activity.status === "ready" ? activity.checkedAt : 0,
    lines,
    prices: livePrices,
    currency,
  };
}
