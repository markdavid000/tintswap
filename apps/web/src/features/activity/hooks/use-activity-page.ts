"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useHiddenBalances } from "@/hooks/use-hidden-balances";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { useWallet } from "@/hooks/use-wallet";
import { type ActivityFilter, groupByDay, matchesFilter } from "../lib/group";
import { useStatement } from "./use-statement";

export function useActivityPage() {
  const wallet = useWallet(sharedCopy.wallet);
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [connectOpen, setConnectOpen] = useState(false);
  const address = wallet.state.status === "connected" ? wallet.state.address : null;
  const activity = useRecentActivity(address);
  const shown =
    activity.status === "ready"
      ? activity.entries.filter((entry) => matchesFilter(entry, filter))
      : [];
  const hidden = useHiddenBalances();
  const statement = useStatement({
    address,
    entries: shown,
    ready: activity.status === "ready",
    hidden,
  });

  return {
    wallet,
    filter,
    setFilter,
    connectOpen,
    setConnectOpen,
    activity,
    total: activity.status === "ready" ? activity.entries.length : 0,
    now: activity.status === "ready" ? activity.checkedAt : 0,
    days: groupByDay(shown),
    statement,
  };
}
