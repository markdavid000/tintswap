"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";
import { useActivityLines } from "./use-activity-lines";

const LATEST_ROWS = 5;

export function useLatestActivity() {
  const wallet = useWallet(sharedCopy.wallet);
  const address = wallet.state.status === "connected" ? wallet.state.address : null;
  const activity = useActivityLines(address);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return {
    address,
    status: activity.status,
    retry: activity.retry,
    now: activity.now,
    lines: activity.lines.slice(0, LATEST_ROWS),
    selected: activity.lines.find((line) => line.item.id === selectedId) ?? null,
    select: setSelectedId,
    prices: activity.prices,
    currency: activity.currency,
  };
}
