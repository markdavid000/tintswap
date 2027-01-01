import type { Hex } from "viem";
import type { AppToken } from "@/config/tokens";

export interface OpenOrder {
  id: bigint;
  tokenA: AppToken;
  tokenB: AppToken;
  expiresAt: bigint;
  sellsA: Hex;
  amount: Hex;
  limitPrice: Hex;
  filled: Hex;
}

export interface ActivePlan {
  id: bigint;
  tokenA: AppToken;
  tokenB: AppToken;
  interval: bigint;
  nextRunAt: bigint;
  endsAt: bigint;
  sellsA: Hex;
  amountPerRun: Hex;
  budgetLeft: Hex;
}

export interface PlanRun {
  hash: Hex;
  paidA: Hex;
  paidB: Hex;
}

export interface Direction {
  sell: AppToken;
  buy: AppToken;
}

export type ListState<T> =
  { status: "loading" } | { status: "ready"; items: T[] } | { status: "failed"; retry: () => void };
