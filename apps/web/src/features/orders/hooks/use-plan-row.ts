"use client";

import type { Address } from "viem";
import { useNow } from "@/hooks/use-now";
import { runsLeft } from "../lib/schedule";
import type { ActivePlan, Direction, PlanRun } from "../types";
import { usePlanActions } from "./use-plan-actions";
import { useRevealValues } from "./use-reveal-values";

type PlanSecrets =
  | { status: "none" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | ({
      status: "revealed";
      budgetLeft: bigint;
      amountPerRun: bigint;
      bought: (run: PlanRun) => bigint | null;
    } & Direction);

export function usePlanRow(plans: Address, plan: ActivePlan, runs: readonly PlanRun[]) {
  const now = useNow();
  const actions = usePlanActions(plan);
  const values = useRevealValues(plans, [
    { handle: plan.sellsA, contract: plans },
    { handle: plan.budgetLeft, contract: plans },
    { handle: plan.amountPerRun, contract: plans },
    ...runs.flatMap((run) => [
      { handle: run.paidA, contract: plan.tokenA.confidentialAddress },
      { handle: run.paidB, contract: plan.tokenB.confidentialAddress },
    ]),
  ]);
  let secrets: PlanSecrets;
  if (values.status !== "revealed") secrets = values;
  else {
    const sellsA = values.read(plan.sellsA);
    const budgetLeft = values.read(plan.budgetLeft);
    const amountPerRun = values.read(plan.amountPerRun);
    secrets =
      typeof sellsA === "boolean" &&
      typeof budgetLeft === "bigint" &&
      typeof amountPerRun === "bigint"
        ? {
            status: "revealed",
            sell: sellsA ? plan.tokenA : plan.tokenB,
            buy: sellsA ? plan.tokenB : plan.tokenA,
            budgetLeft,
            amountPerRun,
            bought: (run) => {
              const paid = values.read(sellsA ? run.paidB : run.paidA);
              return typeof paid === "bigint" ? paid : null;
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
