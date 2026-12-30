"use client";

import { useDeferredValue, useReducer, useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useHiddenBalances } from "@/hooks/use-hidden-balances";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { useWallet } from "@/hooks/use-wallet";
import type { Activity } from "@/lib/activity";
import { describeItem, type ItemView } from "../lib/describe";
import {
  matchesSearch,
  matchesTime,
  matchesType,
  type TimeFilter,
  type TypeFilter,
} from "../lib/filter";
import { mergeActivity, unknownTokenAddresses } from "../lib/merge";
import { localValue } from "../lib/value";
import type { ActivityItem } from "../types";
import { useStatement } from "./use-statement";
import { useTokenNames } from "./use-token-names";
import { useWalletHistory } from "./use-wallet-history";

interface Filters {
  type: TypeFilter;
  time: TimeFilter;
  search: string;
}

type FilterAction =
  | { type: "type"; value: TypeFilter }
  | { type: "time"; value: TimeFilter }
  | { type: "search"; value: string };

function filtersReducer(state: Filters, action: FilterAction): Filters {
  switch (action.type) {
    case "type":
      return { ...state, type: action.value };
    case "time":
      return { ...state, time: action.value };
    case "search":
      return { ...state, search: action.value };
  }
}

export interface ActivityLine {
  item: ActivityItem;
  view: ItemView;
  value: string | null;
}

export function useActivityPage() {
  const wallet = useWallet(sharedCopy.wallet);
  const [filters, dispatch] = useReducer(filtersReducer, {
    type: "all",
    time: "all",
    search: "",
  });
  const search = useDeferredValue(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const address = wallet.state.status === "connected" ? wallet.state.address : null;
  const activity = useRecentActivity(address);
  const history = useWalletHistory(address);
  const records = history.status === "ready" ? history.records : [];
  const names = useTokenNames(unknownTokenAddresses(records));
  const prices = useLivePrices();
  const { currency } = useLocalCurrency();
  const livePrices = prices.status === "ready" ? prices.prices : null;

  const ready = activity.status === "ready" && history.status !== "loading";
  const now = activity.status === "ready" ? activity.checkedAt : 0;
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
  const shown = lines.filter(
    (line) =>
      matchesType(line.item, filters.type) &&
      matchesTime(line.item, filters.time, now) &&
      matchesSearch(line.view, search)
  );
  const statementEntries: Activity[] = shown.flatMap((line) =>
    line.item.source === "app" ? [line.item.entry] : []
  );
  const hidden = useHiddenBalances();
  const statement = useStatement({
    address,
    entries: statementEntries,
    ready,
    hidden,
  });

  return {
    address,
    filters,
    setType: (value: TypeFilter) => dispatch({ type: "type", value }),
    setTime: (value: TimeFilter) => dispatch({ type: "time", value }),
    setSearch: (value: string) => dispatch({ type: "search", value }),
    status:
      activity.status === "failed"
        ? ("failed" as const)
        : ready
          ? ("ready" as const)
          : ("loading" as const),
    retry: activity.status === "failed" ? activity.retry : null,
    incomplete: history.status === "unavailable",
    total: lines.length,
    now,
    lines: shown,
    selected: lines.find((line) => line.item.id === selectedId) ?? null,
    select: setSelectedId,
    statement,
    prices: livePrices,
    currency,
  };
}
