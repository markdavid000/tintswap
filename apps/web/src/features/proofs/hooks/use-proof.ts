"use client";

import { bscTestnetDeployment, tintProofsAbi } from "@tintswap/contracts";
import { zeroAddress } from "viem";
import { useReadContract } from "wagmi";
import { appTokens } from "@/config/tokens";
import { type ProofView, toProofView } from "../lib/proof";

export const WAITING_REFRESH_MS = 5_000;

export type ProofState =
  | { status: "unavailable" }
  | { status: "none" }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "missing" }
  | { status: "ready"; proof: ProofView };

export function useProof(id: bigint | null): ProofState {
  const proofs = bscTestnetDeployment.proofs;
  const read = useReadContract({
    address: proofs ?? zeroAddress,
    abi: tintProofsAbi,
    functionName: "proofOf",
    args: [id ?? 0n],
    query: {
      enabled: proofs !== null && id !== null,
      refetchInterval: (query) =>
        query.state.data && !query.state.data.finalized ? WAITING_REFRESH_MS : false,
    },
  });

  if (proofs === null) return { status: "unavailable" };
  if (id === null) return { status: "none" };
  if (read.data === undefined) {
    if (read.isError) return { status: "failed", retry: () => void read.refetch() };
    return { status: "loading" };
  }
  const proof = toProofView(id, read.data, appTokens);
  return proof ? { status: "ready", proof } : { status: "missing" };
}
