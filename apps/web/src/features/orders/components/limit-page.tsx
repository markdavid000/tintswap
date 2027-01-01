"use client";

import { useJobAddress, useOpenOrders } from "../hooks/use-job-lists";
import { ordersCopy } from "../copy";
import { ComingSoon } from "./coming-soon";
import { JobListView } from "./job-list";
import { LimitForm } from "./limit-form";
import { OrderRow } from "./order-row";

function OpenOrders({ orders }: { orders: `0x${string}` }) {
  const list = useOpenOrders();
  return (
    <JobListView title={ordersCopy.limit.yours} empty={ordersCopy.limit.empty} list={list}>
      {(items) =>
        items.map((order) => <OrderRow key={order.id.toString()} orders={orders} order={order} />)
      }
    </JobListView>
  );
}

export function LimitPage() {
  const orders = useJobAddress("limit");
  if (!orders) return <ComingSoon tab="limit" title={ordersCopy.limit.title} />;
  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-8">
      <LimitForm />
      <OpenOrders orders={orders} />
    </div>
  );
}
