"use client";

import type { Address } from "viem";
import { useNow } from "@/hooks/use-now";
import type { OpenOrder } from "../types";
import { useOrderActions } from "./use-order-actions";
import { useRevealValues } from "./use-reveal-values";

type OrderSecrets =
  | { status: "none" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "revealed"; amount: bigint; limitPrice: bigint; filled: boolean };

export function useOrderRow(orders: Address, order: OpenOrder) {
  const now = useNow();
  const actions = useOrderActions(order);
  const values = useRevealValues(orders, [
    { handle: order.amount, contract: orders },
    { handle: order.limitPrice, contract: orders },
    { handle: order.filled, contract: orders },
  ]);
  let secrets: OrderSecrets;
  if (values.status !== "revealed") secrets = values;
  else {
    const amount = values.read(order.amount);
    const limitPrice = values.read(order.limitPrice);
    const filled = values.read(order.filled);
    secrets =
      typeof amount === "bigint" && typeof limitPrice === "bigint" && typeof filled === "boolean"
        ? { status: "revealed", amount, limitPrice, filled }
        : { status: "loading" };
  }
  return { now, ended: now > 0n && now > order.expiresAt, secrets, ...actions };
}
