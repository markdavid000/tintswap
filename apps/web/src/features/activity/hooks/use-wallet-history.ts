"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { type Address, zeroAddress } from "viem";
import { readWalletHistory, type WalletRecord } from "@/lib/wallet-history";

const FRESH_MS = 60_000;

function walletHistoryQuery(user: Address) {
  return queryOptions({
    queryKey: ["activity", "wallet-history", user.toLowerCase()],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/wallet-history?address=${user}`, { signal });
      return readWalletHistory(await response.json());
    },
    staleTime: FRESH_MS,
    refetchInterval: FRESH_MS * 2,
    placeholderData: undefined,
  });
}

export type WalletHistory =
  { status: "loading" } | { status: "ready"; records: WalletRecord[] } | { status: "unavailable" };

export function useWalletHistory(user: Address | null): WalletHistory {
  const query = useQuery({ ...walletHistoryQuery(user ?? zeroAddress), enabled: user !== null });
  if (query.data?.status === "ready") return { status: "ready", records: query.data.records };
  if (query.data?.status === "unavailable" || query.isError) return { status: "unavailable" };
  return { status: "loading" };
}
