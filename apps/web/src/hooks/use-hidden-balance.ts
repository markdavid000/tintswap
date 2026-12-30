"use client";

import { useConfidentialBalance } from "@zama-fhe/react-sdk";
import { zeroAddress } from "viem";
import { useConnection } from "wagmi";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import { useRevealPermit } from "./use-reveal-permit";

export type HiddenBalance =
  | { status: "none" }
  | { status: "loading" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "revealed"; amount: bigint }
  | { status: "failed"; retry: () => void };

export function useHiddenBalance(token: AppToken | null): HiddenBalance {
  const connection = useConnection();
  const permit = useRevealPermit();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;
  const wanted = token !== null && account !== undefined && permit.status === "granted";
  const balance = useConfidentialBalance(
    { address: token?.confidentialAddress ?? zeroAddress, account },
    { enabled: wanted }
  );

  if (!token || !account || permit.status === "unavailable") return { status: "none" };
  if (permit.status === "checking") return { status: "loading" };
  if (permit.status === "failed") return { status: "failed", retry: permit.retry };
  if (permit.status === "needed") {
    return { status: "sealed", reveal: permit.grant, revealing: permit.granting };
  }
  if (balance.isError && balance.data === undefined) {
    return { status: "failed", retry: () => void balance.refetch() };
  }
  if (balance.data === undefined || balance.isPlaceholderData) return { status: "loading" };
  return { status: "revealed", amount: balance.data };
}
