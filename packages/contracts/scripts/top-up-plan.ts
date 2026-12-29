import { TOP_UP } from "../config/top-up.js";

export interface TopUpState {
  funding: bigint;
  faucet: bigint;
  relayer: bigint | null;
  poolDue: boolean;
}

export interface TopUpPlan {
  faucet: bigint;
  relayer: bigint;
  pool: bigint;
}

function upTo(balance: bigint, floor: bigint, target: bigint): bigint {
  return balance < floor ? target - balance : 0n;
}

function atMost(need: bigint, left: bigint): bigint {
  return need < left ? need : left;
}

export function planTopUp({ funding, faucet, relayer, poolDue }: TopUpState): TopUpPlan {
  const spendable = funding > TOP_UP.fundingReserve ? funding - TOP_UP.fundingReserve : 0n;
  const faucetNeed = upTo(faucet, TOP_UP.faucetFloor, TOP_UP.faucetTarget);
  const faucetSend = atMost(faucetNeed, spendable);
  const relayerNeed =
    relayer === null ? 0n : upTo(relayer, TOP_UP.relayerFloor, TOP_UP.relayerTarget);
  const relayerSend = atMost(relayerNeed, spendable - faucetSend);
  const pool =
    poolDue && spendable >= faucetNeed + relayerNeed + TOP_UP.poolAmount ? TOP_UP.poolAmount : 0n;
  return { faucet: faucetSend, relayer: relayerSend, pool };
}

export function poolWindow(now: bigint): { open: boolean; start: bigint } {
  const start = now - ((now - TOP_UP.firstMonday) % TOP_UP.weekSeconds);
  return { open: now - start < TOP_UP.poolWindowSeconds, start };
}
