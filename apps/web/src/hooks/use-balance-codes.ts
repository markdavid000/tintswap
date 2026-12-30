"use client";

import { confidentialTokenAbi } from "@tintswap/contracts";
import { type Address, type Hex, zeroAddress, zeroHash } from "viem";
import { useReadContracts } from "wagmi";
import { type AppToken, appTokens } from "@/config/tokens";

export type BalanceCodes =
  | { status: "none" }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "ready"; held: readonly { token: AppToken; code: Hex }[] };

export function useBalanceCodes(account: Address | null): BalanceCodes {
  const reads = useReadContracts({
    contracts: appTokens.map((token) => ({
      address: token.confidentialAddress,
      abi: confidentialTokenAbi,
      functionName: "confidentialBalanceOf" as const,
      args: [account ?? zeroAddress] as const,
    })),
    query: { enabled: account !== null },
  });

  if (account === null) return { status: "none" };
  if (reads.data === undefined || reads.isPlaceholderData) {
    if (reads.isError) return { status: "failed", retry: () => void reads.refetch() };
    return { status: "loading" };
  }
  const held: { token: AppToken; code: Hex }[] = [];
  for (const [index, token] of appTokens.entries()) {
    const entry = reads.data[index];
    if (entry?.status !== "success") return { status: "failed", retry: () => void reads.refetch() };
    if (entry.result !== zeroHash) held.push({ token, code: entry.result });
  }
  return { status: "ready", held };
}
