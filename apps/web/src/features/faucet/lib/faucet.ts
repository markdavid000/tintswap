export type ClaimState = { kind: "ready" } | { kind: "waiting"; seconds: bigint };

export function claimState(nextClaimAt: bigint, now: bigint): ClaimState {
  return nextClaimAt <= now ? { kind: "ready" } : { kind: "waiting", seconds: nextClaimAt - now };
}

export function waitParts(seconds: bigint): { hours: number; minutes: number } {
  const minutes = (seconds + 59n) / 60n;
  return { hours: Number(minutes / 60n), minutes: Number(minutes % 60n) };
}

export interface FeeTopUpState {
  used: boolean;
  wallet: bigint;
  faucet: bigint;
  amount: bigint;
  dailyCap: bigint;
  maxRecipientBalance: bigint;
  drippedToday: bigint;
}

export type FeeTopUp = "offer" | "needs-bnb" | "unavailable" | "hidden";

export function feeTopUp(state: FeeTopUpState): FeeTopUp {
  if (state.used) return state.wallet === 0n ? "needs-bnb" : "hidden";
  if (state.wallet > state.maxRecipientBalance) return "hidden";
  if (state.amount === 0n || state.faucet < state.amount) return "unavailable";
  if (state.drippedToday + state.amount > state.dailyCap) return "unavailable";
  return "offer";
}
