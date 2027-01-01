"use client";

import type { Address } from "viem";
import { PanelToggle, SlideOutLayout } from "@/components/shared/slide-out-panel";
import {
  type JobList,
  listCount,
  useActivePlans,
  useJobAddress,
  usePlanRuns,
} from "../hooks/use-job-lists";
import { useListPanel } from "../hooks/use-list-panel";
import type { ActivePlan } from "../types";
import { ordersCopy } from "../copy";
import { CardActions } from "./card-actions";
import { ComingSoon } from "./coming-soon";
import { JobListView } from "./job-list";
import { PlanForm } from "./plan-form";
import { PlanRow } from "./plan-row";

function ActivePlans({ plans, list }: { plans: Address; list: JobList<ActivePlan> }) {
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
  const list = useActivePlans();
  const panel = useListPanel("tintswap-scheduled-buys");
  if (!plans) return <ComingSoon tab="scheduled" title={ordersCopy.plan.title} />;
  return (
    <SlideOutLayout open={panel.open} panel={<ActivePlans plans={plans} list={list} />}>
      <PlanForm
        onCreated={panel.show}
        actions={
          <CardActions infoLabel={ordersCopy.plan.infoLabel} info={ordersCopy.plan.info}>
            <PanelToggle
              open={panel.open}
              label={ordersCopy.plan.panel}
              name={ordersCopy.plan.panelName(listCount(list))}
              count={listCount(list)}
              onToggle={panel.toggle}
            />
          </CardActions>
        }
      />
    </SlideOutLayout>
  );
}
