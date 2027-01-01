import { tintProofsAbi } from "@tintswap/contracts";
import {
  type Address,
  type ContractFunctionReturnType,
  type Log,
  isAddressEqual,
  parseEventLogs,
  zeroAddress,
} from "viem";
import type { AppToken } from "@/config/tokens";

export const MAX_THRESHOLD = 2n ** 64n - 1n;
const PROOF_ID = /^[1-9]\d{0,19}$/;

export type RawProof = ContractFunctionReturnType<typeof tintProofsAbi, "view", "proofOf">;

export type ProofVerdict = "waiting" | "yes" | "no";

export interface ProofView {
  id: bigint;
  holder: Address;
  token: AppToken;
  threshold: bigint;
  createdAt: number;
  checkedAt: number | null;
  verdict: ProofVerdict;
}

export function toProofView(
  id: bigint,
  raw: RawProof,
  tokens: readonly AppToken[]
): ProofView | null {
  if (isAddressEqual(raw.holder, zeroAddress)) return null;
  const token = tokens.find((candidate) =>
    isAddressEqual(candidate.confidentialAddress, raw.token)
  );
  if (!token) return null;
  let verdict: ProofVerdict = "waiting";
  if (raw.finalized) verdict = raw.result ? "yes" : "no";
  return {
    id,
    holder: raw.holder,
    token,
    threshold: raw.threshold,
    createdAt: Number(raw.provenAt),
    checkedAt: raw.finalized ? Number(raw.checkedAt) : null,
    verdict,
  };
}

export function parseProofId(text: string): bigint | null {
  return PROOF_ID.test(text) ? BigInt(text) : null;
}

export function proofPath(id: bigint) {
  return `/proof/${id.toString()}`;
}

export function proofIdFromLogs(logs: readonly Log[], proofs: Address): bigint | null {
  const [event] = parseEventLogs({
    abi: tintProofsAbi,
    eventName: "ProofRequested",
    logs: logs.filter((log) => isAddressEqual(log.address, proofs)),
  });
  return event ? event.args.proofId : null;
}

export function formatWhen(seconds: number) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(seconds * 1000);
}
