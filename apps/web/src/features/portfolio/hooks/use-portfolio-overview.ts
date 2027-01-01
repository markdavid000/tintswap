"use client";

import { sharedCopy } from "@/components/shared/copy";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { useWallet } from "@/hooks/use-wallet";
import { useHoldings } from "./use-holdings";
import { useReceive } from "./use-receive";

const RECENT_ROWS = 5;
const TOP_TOKENS = 5;

export function usePortfolioOverview() {
  const wallet = useWallet(sharedCopy.wallet);
  const address = wallet.state.status === "connected" ? wallet.state.address : null;
  const holdings = useHoldings();
  const activity = useRecentActivity(address);
  const receive = useReceive(address);
  return {
    address,
    holdings,
    top: holdings.status === "ready" ? holdings.holdings.held.slice(0, TOP_TOKENS) : [],
    activity,
    recent: activity.status === "ready" ? activity.entries.slice(0, RECENT_ROWS) : [],
    receive,
  };
}
