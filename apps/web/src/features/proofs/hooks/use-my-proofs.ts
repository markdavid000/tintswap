"use client";

import { bscTestnetDeployment, tintProofsAbi } from "@tintswap/contracts";
import { type Address, zeroAddress } from "viem";
import { useReadContracts } from "wagmi";
import { appTokens } from "@/config/tokens";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { type ProofView, toProofView } from "../lib/proof";
import { WAITING_REFRESH_MS } from "./use-proof";

export type MyProofs =
  | { status: "none" }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "ready"; proofs: ProofView[] };

export function useMyProofs(account: Address | null): MyProofs {
  const address = bscTestnetDeployment.proofs;
  const activity = useRecentActivity(address === null ? null : account);
  const ids =
    activity.status === "ready"
      ? activity.entries.flatMap((entry) => (entry.kind === "proof" ? [entry.proofId] : []))
      : [];
  const reads = useReadContracts({
    contracts: ids.map((id) => ({
      address: address ?? zeroAddress,
      abi: tintProofsAbi,
      functionName: "proofOf" as const,
      args: [id] as const,
    })),
    query: {
      enabled: address !== null && ids.length > 0,
      refetchInterval: (query) =>
        query.state.data?.some((entry) => entry.status === "success" && !entry.result.finalized)
          ? WAITING_REFRESH_MS
          : false,
    },
  });

  if (address === null || account === null) return { status: "none" };
  if (activity.status === "failed") return { status: "failed", retry: activity.retry };
  if (activity.status === "loading") return { status: "loading" };
  if (ids.length === 0) return { status: "ready", proofs: [] };
  if (reads.data === undefined) {
    if (reads.isError) return { status: "failed", retry: () => void reads.refetch() };
    return { status: "loading" };
  }
  const proofs: ProofView[] = [];
  for (const [index, id] of ids.entries()) {
    const entry = reads.data[index];
    if (entry?.status !== "success") return { status: "failed", retry: () => void reads.refetch() };
    const proof = toProofView(id, entry.result, appTokens);
    if (proof) proofs.push(proof);
  }
  return { status: "ready", proofs };
}
