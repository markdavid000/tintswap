"use client";

import { erc20Abi, zeroAddress } from "viem";
import { useBalance, useConnection, useReadContract } from "wagmi";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";

export const NATIVE_KEY = "BNB";

export type PublicBalance =
  | { status: "none" }
  | { status: "loading" }
  | { status: "ready"; amount: bigint }
  | { status: "failed"; retry: () => void };

export function visibleSymbol(token: AppToken): string {
  return token.key === NATIVE_KEY ? token.symbol : token.publicSymbol;
}

export function toHiddenUnits(token: AppToken, raw: bigint): bigint {
  return raw / 10n ** BigInt(token.publicDecimals - token.decimals);
}

export function toPublicUnits(token: AppToken, amount: bigint): bigint {
  return amount * 10n ** BigInt(token.publicDecimals - token.decimals);
}

export function usePublicBalance(token: AppToken | null): PublicBalance {
  const connection = useConnection();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;
  const native = token?.key === NATIVE_KEY;
  const enabled = token !== null && account !== undefined;
  const coin = useBalance({
    address: account,
    chainId: appChain.id,
    query: { enabled: enabled && native },
  });
  const erc20 = useReadContract({
    address: token?.address ?? zeroAddress,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account ?? zeroAddress],
    chainId: appChain.id,
    query: { enabled: enabled && !native },
  });

  if (!token || !account) return { status: "none" };
  const read = native
    ? {
        data: coin.data?.value,
        stale: coin.isPlaceholderData,
        isError: coin.isError,
        refetch: coin.refetch,
      }
    : {
        data: erc20.data,
        stale: erc20.isPlaceholderData,
        isError: erc20.isError,
        refetch: erc20.refetch,
      };
  if (read.isError && read.data === undefined) {
    return { status: "failed", retry: () => void read.refetch() };
  }
  if (read.data === undefined || read.stale) return { status: "loading" };
  return { status: "ready", amount: toHiddenUnits(token, read.data) };
}
