"use client";

import type { Address } from "viem";
import { Button } from "@/components/ui/button";
import { formatAmount, formatCompact } from "@/lib/amount";
import { usePlanRow } from "../hooks/use-plan-row";
import { relativeTime } from "../lib/time";
import type { ActivePlan, PlanRun } from "../types";
import { ordersCopy } from "../copy";
import { HiddenFigure } from "./hidden-figure";
import { PairIcons } from "./pair-icons";
import { RevealControl } from "./reveal-control";

const copy = ordersCopy.plan;
const EVERY: Record<string, string> = {
  "3600": copy.every.hourly,
  "86400": copy.every.daily,
  "604800": copy.every.weekly,
};

interface PlanRowProps {
  plans: Address;
  plan: ActivePlan;
  runs: readonly PlanRun[];
}

export function PlanRow({ plans, plan, runs }: PlanRowProps) {
  const row = usePlanRow(plans, plan, runs);
  const secrets = row.secrets.status === "revealed" ? row.secrets : null;
  const busy = row.runNow.working || row.cancel.working;
  const every = EVERY[plan.interval.toString()] ?? copy.everyOther(Number(plan.interval / 3600n));
  let timing = "";
  if (row.ended) timing = copy.ended;
  else if (row.due) timing = copy.due;
  else if (row.now > 0n) timing = copy.nextRun(relativeTime(plan.nextRunAt, row.now));

  return (
    <li className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-4">
      <div className="flex items-center gap-3">
        <PairIcons sell={plan.sell} buy={plan.buy} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{copy.pair(plan.sell.symbol, plan.buy.symbol)}</p>
          <p className="text-sm text-muted-foreground">{ordersCopy.meta(every, timing)}</p>
        </div>
        <RevealControl secrets={row.secrets} />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <HiddenFigure
          label={copy.left}
          value={
            secrets &&
            `${formatCompact(secrets.budgetLeft, plan.sell.decimals)} ${plan.sell.symbol}`
          }
          full={
            secrets && `${formatAmount(secrets.budgetLeft, plan.sell.decimals)} ${plan.sell.symbol}`
          }
        />
        <HiddenFigure
          label={copy.each}
          value={
            secrets &&
            `${formatCompact(secrets.amountPerRun, plan.sell.decimals)} ${plan.sell.symbol}`
          }
          full={
            secrets &&
            `${formatAmount(secrets.amountPerRun, plan.sell.decimals)} ${plan.sell.symbol}`
          }
        />
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-muted-foreground">{copy.buysLeft}</dt>
          <dd className="text-base font-semibold">{copy.runsLeft(row.ended ? 0 : row.left)}</dd>
        </div>
      </dl>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-muted-foreground">{copy.bought}</p>
        {runs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{copy.noRuns}</p>
        ) : (
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {runs.map((run, index) => {
              const bought = secrets ? secrets.bought(run.bought) : null;
              return (
                <HiddenFigure
                  key={run.hash}
                  label={copy.run(index + 1)}
                  value={
                    bought === null
                      ? null
                      : `${formatCompact(bought, plan.buy.decimals)} ${plan.buy.symbol}`
                  }
                  full={
                    bought === null
                      ? null
                      : `${formatAmount(bought, plan.buy.decimals)} ${plan.buy.symbol}`
                  }
                />
              );
            })}
          </dl>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {row.due && (
          <Button size="chip" variant="outline" disabled={busy} onClick={() => row.runNow.start()}>
            {row.runNow.working ? row.runNow.label : copy.runNow}
          </Button>
        )}
        <Button size="chip" variant="ghost" disabled={busy} onClick={() => row.cancel.start()}>
          {row.cancel.working ? row.cancel.label : copy.stop}
        </Button>
      </div>
    </li>
  );
}
