"use client";

import { erc20Abi, zeroAddress } from "viem";
import { useBalance, useConnection, useReadContracts } from "wagmi";
import { appChain } from "@/config/chain";
import { appTokens } from "@/config/tokens";
import { NATIVE_KEY, toHiddenUnits } from "./use-public-balance";

const TOKENS = appTokens.filter((token) => token.key !== NATIVE_KEY);
const NATIVE = appTokens.find((token) => token.key === NATIVE_KEY);

export type PublicBalances =
  | { status: "none" }
  | { status: "loading" }
  | { status: "empty" }
  | { status: "ready"; amounts: ReadonlyMap<string, bigint> }
  | { status: "failed"; retry: () => void };

export function usePublicBalances(): PublicBalances {
  const connection = useConnection();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;
  const reads = useReadContracts({
    contracts: TOKENS.map(
      (token) =>
        ({
          address: token.address,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [account ?? zeroAddress],
          chainId: appChain.id,
        }) as const
    ),
    query: { enabled: account !== undefined },
  });
  const coin = useBalance({
    address: account,
    chainId: appChain.id,
    query: { enabled: account !== undefined },
  });

  if (!account) return { status: "none" };
  if ((reads.isError && reads.data === undefined) || (coin.isError && coin.data === undefined)) {
    return {
      status: "failed",
      retry: () => {
        void reads.refetch();
        void coin.refetch();
      },
    };
  }
  if (
    reads.data === undefined ||
    coin.data === undefined ||
    reads.isPlaceholderData ||
    coin.isPlaceholderData
  ) {
    return { status: "loading" };
  }
  const amounts = new Map<string, bigint>();
  TOKENS.forEach((token, index) => {
    const entry = reads.data[index];
    if (entry?.status === "success") amounts.set(token.key, toHiddenUnits(token, entry.result));
  });
  if (NATIVE) amounts.set(NATIVE.key, toHiddenUnits(NATIVE, coin.data.value));
  const empty = [...amounts.values()].every((amount) => amount === 0n);
  return empty ? { status: "empty" } : { status: "ready", amounts };
}
