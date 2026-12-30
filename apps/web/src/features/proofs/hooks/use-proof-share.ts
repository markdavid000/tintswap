"use client";

import { parseProofId } from "../lib/proof";
import { useCopyLink } from "./use-copy-link";
import { type ProofState, useProof } from "./use-proof";

type ProofShareState = ProofState | { status: "invalid" };

export function useProofShare(idText: string) {
  const id = parseProofId(idText);
  const proof = useProof(id);
  const links = useCopyLink();
  const state: ProofShareState =
    id === null && proof.status !== "unavailable" ? { status: "invalid" } : proof;
  return { state, links };
}
