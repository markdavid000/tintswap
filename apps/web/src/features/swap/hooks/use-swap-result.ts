"use client";

import { useDecryptValues } from "@zama-fhe/react-sdk";
import { useRevealPermit } from "@/hooks/use-reveal-permit";
import type { SwapOutcome } from "./use-swap";

export type SwapResult =
  | { status: "none" }
  | { status: "loading" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "filled"; received: bigint }
  | { status: "returned"; refunded: bigint }
  | { status: "failed"; retry: () => void }
  | { status: "unreadable" };

export function useSwapResult(outcome: SwapOutcome | null): SwapResult {
  const permit = useRevealPermit();
  const inputs = [
    ...(outcome?.received
      ? [{ encryptedValue: outcome.received, contractAddress: outcome.bought.confidentialAddress }]
      : []),
    ...(outcome?.refunded
      ? [{ encryptedValue: outcome.refunded, contractAddress: outcome.sold.confidentialAddress }]
      : []),
  ];
  const decrypted = useDecryptValues(inputs, {
    enabled: permit.status === "granted" && Boolean(outcome?.received),
  });

  if (!outcome) return { status: "none" };
  if (!outcome.received) return { status: "unreadable" };
  if (permit.status === "needed") {
    return { status: "sealed", reveal: permit.grant, revealing: permit.granting };
  }
  if (permit.status === "failed") return { status: "failed", retry: permit.retry };
  if (decrypted.isError) return { status: "failed", retry: () => void decrypted.refetch() };
  const received = decrypted.data?.[outcome.received];
  if (typeof received !== "bigint") return { status: "loading" };
  if (received > 0n) return { status: "filled", received };
  const refunded = outcome.refunded ? decrypted.data?.[outcome.refunded] : undefined;
  return typeof refunded === "bigint" ? { status: "returned", refunded } : { status: "loading" };
}
