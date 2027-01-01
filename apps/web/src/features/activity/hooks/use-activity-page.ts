"use client";

import { useDeferredValue, useReducer, useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useHiddenBalances } from "@/hooks/use-hidden-balances";
import { useWallet } from "@/hooks/use-wallet";
import type { Activity } from "@/lib/activity";
import {
  matchesSearch,
  matchesTime,
  matchesType,
  type TimeFilter,
  type TypeFilter,
} from "../lib/filter";
import { pageCount, pageSlice } from "../lib/pages";
import { useActivityLines } from "./use-activity-lines";
import { useStatement } from "./use-statement";

interface Filters {
  type: TypeFilter;
  time: TimeFilter;
  search: string;
  page: number;
}

type FilterAction =
  | { type: "type"; value: TypeFilter }
  | { type: "time"; value: TimeFilter }
  | { type: "search"; value: string }
  | { type: "page"; value: number };

function filtersReducer(state: Filters, action: FilterAction): Filters {
  switch (action.type) {
    case "type":
      return { ...state, type: action.value, page: 1 };
    case "time":
      return { ...state, time: action.value, page: 1 };
    case "search":
      return { ...state, search: action.value, page: 1 };
    case "page":
      return { ...state, page: action.value };
  }
}

export function useActivityPage() {
  const wallet = useWallet(sharedCopy.wallet);
  const [filters, dispatch] = useReducer(filtersReducer, {
    type: "all",
    time: "all",
    search: "",
    page: 1,
  });
  const search = useDeferredValue(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const address = wallet.state.status === "connected" ? wallet.state.address : null;
  const activity = useActivityLines(address);
  const ready = activity.status === "ready";

  const shown = activity.lines.filter(
    (line) =>
      matchesType(line.item, filters.type) &&
      matchesTime(line.item, filters.time, activity.now) &&
      matchesSearch(line.view, search)
  );
  const pages = pageCount(shown.length);
  const page = Math.min(filters.page, pages);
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
    status: activity.status,
    retry: activity.retry,
    incomplete: activity.incomplete,
    total: activity.lines.length,
    matching: shown.length,
    now: activity.now,
    lines: pageSlice(shown, page),
    page,
    pages,
    setPage: (value: number) => dispatch({ type: "page", value }),
    selected: activity.lines.find((line) => line.item.id === selectedId) ?? null,
    select: setSelectedId,
    statement,
    prices: activity.prices,
    currency: activity.currency,
  };
}
