import type { Hex } from "viem";
import type { AppToken } from "@/config/tokens";

export type OrderSide = "sell" | "buy";

export interface OpenOrder {
  id: bigint;
  side: OrderSide;
  sell: AppToken;
  buy: AppToken;
  expiresAt: bigint;
  amount: Hex;
  limitPrice: Hex;
  filled: Hex;
}

export interface ActivePlan {
  id: bigint;
  sell: AppToken;
  buy: AppToken;
  interval: bigint;
  nextRunAt: bigint;
  endsAt: bigint;
  amountPerRun: Hex;
  budgetLeft: Hex;
}

export interface PlanRun {
  hash: Hex;
  bought: Hex;
}

export type ListState<T> =
  { status: "loading" } | { status: "ready"; items: T[] } | { status: "failed"; retry: () => void };
