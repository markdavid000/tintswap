"use client";

import type { Address } from "viem";
import { useNow } from "@/hooks/use-now";
import { rateFromLimit } from "../lib/terms";
import type { Direction, OpenOrder } from "../types";
import { useOrderActions } from "./use-order-actions";
import { useRevealValues } from "./use-reveal-values";

type OrderSecrets =
  | { status: "none" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | ({ status: "revealed"; amount: bigint; rate: bigint; filled: boolean } & Direction);

export function useOrderRow(orders: Address, order: OpenOrder) {
  const now = useNow();
  const actions = useOrderActions(order);
  const values = useRevealValues(orders, [
    { handle: order.sellsA, contract: orders },
    { handle: order.amount, contract: orders },
    { handle: order.limitPrice, contract: orders },
    { handle: order.filled, contract: orders },
  ]);
  let secrets: OrderSecrets;
  if (values.status !== "revealed") secrets = values;
  else {
    const sellsA = values.read(order.sellsA);
    const amount = values.read(order.amount);
    const limit = values.read(order.limitPrice);
    const filled = values.read(order.filled);
    secrets =
      typeof sellsA === "boolean" &&
      typeof amount === "bigint" &&
      typeof limit === "bigint" &&
      typeof filled === "boolean"
        ? {
            status: "revealed",
            sell: sellsA ? order.tokenA : order.tokenB,
            buy: sellsA ? order.tokenB : order.tokenA,
            amount,
            rate: rateFromLimit(sellsA, limit),
            filled,
          }
        : { status: "loading" };
  }
  return { now, ended: now > 0n && now > order.expiresAt, secrets, ...actions };
}
