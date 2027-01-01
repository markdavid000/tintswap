"use client";

import { PanelToggle, SlideOutLayout } from "@/components/shared/slide-out-panel";
import { listCount, useJobAddress, useOpenOrders } from "../hooks/use-job-lists";
import { useListPanel } from "../hooks/use-list-panel";
import { ordersCopy } from "../copy";
import { CardActions } from "./card-actions";
import { ComingSoon } from "./coming-soon";
import { JobListView } from "./job-list";
import { LimitForm } from "./limit-form";
import { OrderRow } from "./order-row";

export function LimitPage() {
  const orders = useJobAddress("limit");
  const list = useOpenOrders();
  const panel = useListPanel("tintswap-limit-orders");
  if (!orders) return <ComingSoon tab="limit" title={ordersCopy.limit.title} />;
  return (
    <SlideOutLayout
      open={panel.open}
      panel={
        <JobListView title={ordersCopy.limit.yours} empty={ordersCopy.limit.empty} list={list}>
          {(items) =>
            items.map((order) => (
              <OrderRow key={order.id.toString()} orders={orders} order={order} />
            ))
          }
        </JobListView>
      }
    >
      <LimitForm
        onPlaced={panel.show}
        actions={
          <CardActions infoLabel={ordersCopy.limit.infoLabel} info={ordersCopy.limit.info}>
            <PanelToggle
              open={panel.open}
              label={ordersCopy.limit.panel}
              name={ordersCopy.limit.panelName(listCount(list))}
              count={listCount(list)}
              onToggle={panel.toggle}
            />
          </CardActions>
        }
      />
    </SlideOutLayout>
  );
}
