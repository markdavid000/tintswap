"use client";

import { type Address, erc20Abi } from "viem";
import { useReadContracts } from "wagmi";
import { appChain } from "@/config/chain";
import type { TokenName, TokenNames } from "../types";

export function useTokenNames(addresses: readonly Address[]): TokenNames {
  const reads = useReadContracts({
    allowFailure: true,
    contracts: addresses.flatMap((address) => [
      { address, abi: erc20Abi, functionName: "symbol", chainId: appChain.id } as const,
      { address, abi: erc20Abi, functionName: "decimals", chainId: appChain.id } as const,
    ]),
    query: { enabled: addresses.length > 0, staleTime: Infinity },
  });
  const names = new Map<string, TokenName>();
  if (!reads.data) return names;
  addresses.forEach((address, index) => {
    const symbol = reads.data[index * 2];
    const decimals = reads.data[index * 2 + 1];
    names.set(address.toLowerCase(), {
      symbol:
        symbol?.status === "success" && typeof symbol.result === "string" ? symbol.result : null,
      decimals:
        decimals?.status === "success" && typeof decimals.result === "number"
          ? decimals.result
          : null,
    });
  });
  return names;
}
