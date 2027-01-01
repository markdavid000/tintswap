"use client";

import type { Hash } from "viem";
import { useTransactionReceipt } from "wagmi";
import { appChain } from "@/config/chain";

export type ReceiptFee =
  | { status: "loading" }
  | { status: "ready"; fee: bigint; from: `0x${string}`; to: `0x${string}` | null }
  | { status: "failed"; retry: () => void };

export function useReceiptFee(hash: Hash | null): ReceiptFee {
  const receipt = useTransactionReceipt({
    hash: hash ?? undefined,
    chainId: appChain.id,
    query: { enabled: hash !== null, staleTime: Infinity },
  });
  if (receipt.data) {
    return {
      status: "ready",
      fee: receipt.data.gasUsed * receipt.data.effectiveGasPrice,
      from: receipt.data.from,
      to: receipt.data.to,
    };
  }
  if (receipt.isError) return { status: "failed", retry: () => void receipt.refetch() };
  return { status: "loading" };
}
