"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { useWallet } from "@/hooks/use-wallet";
import { type ActivityFilter, groupByDay, matchesFilter } from "../lib/group";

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
  };
}
