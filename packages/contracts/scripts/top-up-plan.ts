import { TOP_UP } from "../config/top-up.js";

export interface TopUpState {
  funding: bigint;
  faucet: bigint;
  poolDue: boolean;
}

export interface TopUpPlan {
  faucet: bigint;
  pool: bigint;
}

export function planTopUp({ funding, faucet, poolDue }: TopUpState): TopUpPlan {
  const spendable = funding > TOP_UP.fundingReserve ? funding - TOP_UP.fundingReserve : 0n;
  const faucetNeed = faucet < TOP_UP.faucetFloor ? TOP_UP.faucetTarget - faucet : 0n;
  const faucetSend = faucetNeed < spendable ? faucetNeed : spendable;
  const pool = poolDue && spendable >= faucetNeed + TOP_UP.poolAmount ? TOP_UP.poolAmount : 0n;
  return { faucet: faucetSend, pool };
}

export function poolWindow(now: bigint): { open: boolean; start: bigint } {
  const start = now - ((now - TOP_UP.firstMonday) % TOP_UP.weekSeconds);
  return { open: now - start < TOP_UP.poolWindowSeconds, start };
}
