"use client";

import { useDecryptValues } from "@zama-fhe/react-sdk";
import type { Address, Hex } from "viem";
import { useRevealPermit } from "@/hooks/use-reveal-permit";

export interface HiddenValue {
  handle: Hex;
  contract: Address;
}

export type RevealedValues =
  | { status: "none" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "revealed"; read: (handle: Hex) => bigint | boolean | null };

export function useRevealValues(job: Address, values: readonly HiddenValue[]): RevealedValues {
  const permit = useRevealPermit([job]);
  const decrypted = useDecryptValues(
    values.map((value) => ({ encryptedValue: value.handle, contractAddress: value.contract })),
    { enabled: permit.status === "granted" && values.length > 0 }
  );

  if (values.length === 0 || permit.status === "unavailable") return { status: "none" };
  if (permit.status === "checking") return { status: "loading" };
  if (permit.status === "failed") return { status: "failed", retry: permit.retry };
  if (permit.status === "needed") {
    return { status: "sealed", reveal: permit.grant, revealing: permit.granting };
  }
  if (decrypted.isError) return { status: "failed", retry: () => void decrypted.refetch() };
  const data = decrypted.data;
  if (!data) return { status: "loading" };
  return {
    status: "revealed",
    read: (handle) => {
      const value = data[handle];
      return typeof value === "bigint" || typeof value === "boolean" ? value : null;
    },
  };
}
