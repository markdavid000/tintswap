"use client";

import type { Address, Hex } from "viem";
import { useNow } from "@/hooks/use-now";
import { runsLeft } from "../lib/schedule";
import type { ActivePlan, PlanRun } from "../types";
import { usePlanActions } from "./use-plan-actions";
import { useRevealValues } from "./use-reveal-values";

type PlanSecrets =
  | { status: "none" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | {
      status: "revealed";
      budgetLeft: bigint;
      amountPerRun: bigint;
      bought: (handle: Hex) => bigint | null;
    };

export function usePlanRow(plans: Address, plan: ActivePlan, runs: readonly PlanRun[]) {
  const now = useNow();
  const actions = usePlanActions(plan);
  const values = useRevealValues(plans, [
    { handle: plan.budgetLeft, contract: plans },
    { handle: plan.amountPerRun, contract: plans },
    ...runs.map((run) => ({ handle: run.bought, contract: plan.buy.confidentialAddress })),
  ]);
  let secrets: PlanSecrets;
  if (values.status !== "revealed") secrets = values;
  else {
    const budgetLeft = values.read(plan.budgetLeft);
    const amountPerRun = values.read(plan.amountPerRun);
    secrets =
      typeof budgetLeft === "bigint" && typeof amountPerRun === "bigint"
        ? {
            status: "revealed",
            budgetLeft,
            amountPerRun,
            bought: (handle) => {
              const value = values.read(handle);
              return typeof value === "bigint" ? value : null;
            },
          }
        : { status: "loading" };
  }
  const ended = now > 0n && now > plan.endsAt;
  const due = !ended && now > 0n && now >= plan.nextRunAt;
  return {
    now,
    ended,
    due,
    left: runsLeft(plan.nextRunAt, plan.endsAt, plan.interval),
    secrets,
    ...actions,
  };
}
