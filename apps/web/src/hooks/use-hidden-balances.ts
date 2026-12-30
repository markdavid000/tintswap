"use client";

import { confidentialTokenAbi } from "@tintswap/contracts";
import { useConfidentialBalances } from "@zama-fhe/react-sdk";
import { isAddressEqual, zeroAddress, zeroHash } from "viem";
import { useConnection, useReadContracts } from "wagmi";
import { appChain } from "@/config/chain";
import { appTokens } from "@/config/tokens";
import { useRevealPermit } from "./use-reveal-permit";

const HIDDEN_TOKENS = appTokens.map((token) => token.confidentialAddress);

export type HiddenBalances =
  | { status: "none" }
  | { status: "loading" }
  | { status: "empty" }
  | { status: "sealed"; held: ReadonlySet<string>; reveal: () => void; revealing: boolean }
  | { status: "revealed"; amounts: ReadonlyMap<string, bigint> }
  | { status: "failed"; retry: () => void };

export function useHiddenBalances(): HiddenBalances {
  const connection = useConnection();
  const permit = useRevealPermit();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;
  const handles = useReadContracts({
    contracts: appTokens.map((token) => ({
      address: token.confidentialAddress,
      abi: confidentialTokenAbi,
      functionName: "confidentialBalanceOf",
      args: [account ?? zeroAddress],
    })),
    query: { enabled: account !== undefined },
  });
  const balances = useConfidentialBalances(
    { addresses: HIDDEN_TOKENS, account },
    { enabled: account !== undefined && permit.status === "granted" }
  );

  if (!account || permit.status === "unavailable") return { status: "none" };
  const empty =
    !handles.isPlaceholderData &&
    handles.data?.every((entry) => entry.status === "success" && entry.result === zeroHash);
  if (empty) return { status: "empty" };
  if (permit.status === "checking") return { status: "loading" };
  if (permit.status === "failed") return { status: "failed", retry: permit.retry };
  if (permit.status === "needed") {
    const held = new Set(
      appTokens
        .filter((_token, index) => {
          const entry = handles.isPlaceholderData ? undefined : handles.data?.[index];
          return entry?.status === "success" && entry.result !== zeroHash;
        })
        .map((token) => token.key)
    );
    return { status: "sealed", held, reveal: permit.grant, revealing: permit.granting };
  }
  if (balances.isError && balances.data === undefined) {
    return { status: "failed", retry: () => void balances.refetch() };
  }
  if (balances.data === undefined || balances.isPlaceholderData) return { status: "loading" };
  const results = [...balances.data.results];
  const amounts = new Map<string, bigint>();
  for (const token of appTokens) {
    const found = results.find(([address]) => isAddressEqual(address, token.confidentialAddress));
    if (found) amounts.set(token.key, found[1]);
  }
  return { status: "revealed", amounts };
}
