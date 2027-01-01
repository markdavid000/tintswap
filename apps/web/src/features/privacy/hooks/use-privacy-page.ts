"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useBalanceCodes } from "@/hooks/use-balance-codes";
import { useHiddenBalances } from "@/hooks/use-hidden-balances";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { useWallet } from "@/hooks/use-wallet";

const RECORD_SIZE = 8;

export type PrivacyTab = "balances" | "activity" | "who";

export function usePrivacyPage() {
  const wallet = useWallet(sharedCopy.wallet);
  const [connectOpen, setConnectOpen] = useState(false);
  const [tab, setTab] = useState<PrivacyTab>("balances");
  const address = wallet.state.status === "connected" ? wallet.state.address : null;
  const codes = useBalanceCodes(address);
  const hidden = useHiddenBalances();
  const activity = useRecentActivity(address);

  return {
    wallet,
    tab,
    setTab,
    connectOpen,
    setConnectOpen,
    codes,
    hidden,
    activity,
    record: activity.status === "ready" ? activity.entries.slice(0, RECORD_SIZE) : [],
    hasMore: activity.status === "ready" && activity.entries.length > RECORD_SIZE,
  };
}
