"use client";

import type { Address } from "viem";
import { useActivePlans, useJobAddress, usePlanRuns } from "../hooks/use-job-lists";
import { ordersCopy } from "../copy";
import { ComingSoon } from "./coming-soon";
import { JobListView } from "./job-list";
import { PlanForm } from "./plan-form";
import { PlanRow } from "./plan-row";

function ActivePlans({ plans }: { plans: Address }) {
  const list = useActivePlans();
  const runs = usePlanRuns(list.status === "ready" ? list.items.map((plan) => plan.id) : []);
  return (
    <JobListView title={ordersCopy.plan.yours} empty={ordersCopy.plan.empty} list={list}>
      {(items) =>
        items.map((plan) => (
          <PlanRow
            key={plan.id.toString()}
            plans={plans}
            plan={plan}
            runs={runs?.[plan.id.toString()] ?? []}
          />
        ))
      }
    </JobListView>
  );
}

export function ScheduledPage() {
  const plans = useJobAddress("plans");
  if (!plans) return <ComingSoon tab="scheduled" title={ordersCopy.plan.title} />;
  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-8">
      <PlanForm />
      <ActivePlans plans={plans} />
    </div>
  );
}
