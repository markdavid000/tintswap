import { isAddressEqual, parseEventLogs, type Address, type Hash, type Log } from "viem";
import { tintFaucetAbi, tintSwapPoolAbi } from "@tintswap/contracts";
import type { AppToken } from "@/config/tokens";

export type LimitStep = "placed" | "tried" | "cancelled";
export type PlanStep = "created" | "ran" | "cancelled";

export type Activity =
  | { kind: "swap"; hash: Hash; time: number; tokens: [AppToken, AppToken] }
  | { kind: "claim"; hash: Hash; time: number; hidden: boolean; tokens: AppToken[] }
  | { kind: "bnb"; hash: Hash; time: number; amount: bigint }
  | { kind: "shield"; hash: Hash; time: number; tokens: [AppToken]; amount: bigint }
  | { kind: "unshield"; hash: Hash; time: number; tokens: [AppToken]; amount: bigint }
  | { kind: "send"; hash: Hash; time: number; tokens: [AppToken]; amount: bigint; to: Address }
  | {
      kind: "proof";
      hash: Hash;
      time: number;
      tokens: [AppToken];
      threshold: bigint;
      proofId: bigint;
    }
  | { kind: "limit"; step: LimitStep; hash: Hash; time: number; tokens: [AppToken, AppToken] }
  | { kind: "plan"; step: PlanStep; hash: Hash; time: number; tokens: [AppToken, AppToken] };

const ACTIVITY_ABI = [...tintSwapPoolAbi, ...tintFaucetAbi];
export const ACTIVITY_EVENTS = ["Swapped", "Claimed", "ClaimedConfidential", "FeeDripped"] as const;

function byAddress(tokens: readonly AppToken[], address: `0x${string}`) {
  return (
    tokens.find(
      (token) =>
        isAddressEqual(token.address, address) || isAddressEqual(token.confidentialAddress, address)
    ) ?? null
  );
}

export function toActivity(logs: readonly Log[], tokens: readonly AppToken[]): Activity[] {
  const entries: Activity[] = [];
  const claims = new Map<string, Extract<Activity, { kind: "claim" }>>();
  for (const event of parseEventLogs({
    abi: ACTIVITY_ABI,
    eventName: [...ACTIVITY_EVENTS],
    logs: [...logs],
  })) {
    const hash = event.transactionHash;
    const time = Number(event.blockTimestamp ?? 0n);
    if (event.eventName === "Swapped") {
      const a = byAddress(tokens, event.args.tokenA);
      const b = byAddress(tokens, event.args.tokenB);
      if (a && b) entries.push({ kind: "swap", hash, time, tokens: [a, b] });
    } else if (event.eventName === "FeeDripped") {
      entries.push({ kind: "bnb", hash, time, amount: event.args.amount });
    } else {
      const token = byAddress(tokens, event.args.token);
      if (!token) continue;
      const hidden = event.eventName === "ClaimedConfidential";
      const key = `${hash}:${hidden}`;
      const claim = claims.get(key);
      if (claim) {
        claim.tokens.push(token);
      } else {
        const fresh = { kind: "claim" as const, hash, time, hidden, tokens: [token] };
        claims.set(key, fresh);
        entries.push(fresh);
      }
    }
  }
  return entries.sort((a, b) => b.time - a.time);
}
