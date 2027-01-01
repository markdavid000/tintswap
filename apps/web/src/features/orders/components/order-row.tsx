"use client";

import type { Address } from "viem";
import { Button } from "@/components/ui/button";
import { formatAmount, formatCompact } from "@/lib/amount";
import { useOrderRow } from "../hooks/use-order-row";
import { formatPrice } from "../lib/terms";
import { relativeTime } from "../lib/time";
import type { OpenOrder } from "../types";
import { ordersCopy } from "../copy";
import { HiddenFigure } from "./hidden-figure";
import { PairIcons } from "./pair-icons";
import { RevealControl } from "./reveal-control";

const copy = ordersCopy.limit;

export function OrderRow({ orders, order }: { orders: Address; order: OpenOrder }) {
  const row = useOrderRow(orders, order);
  const secrets = row.secrets.status === "revealed" ? row.secrets : null;
  const quote = order.side === "sell" ? order.buy : order.sell;
  const busy = row.tryNow.working || row.cancel.working;

  return (
    <li className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-4">
      <div className="flex items-center gap-3">
        <PairIcons sell={order.sell} buy={order.buy} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {copy.sellsFor(order.sell.symbol, order.buy.symbol)}
          </p>
          <p className="text-sm text-muted-foreground">
            {ordersCopy.meta(
              copy.sideShort[order.side],
              row.ended
                ? copy.ended
                : row.now > 0n
                  ? copy.endsAt(relativeTime(order.expiresAt, row.now))
                  : ""
            )}
          </p>
        </div>
        <RevealControl secrets={row.secrets} />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <HiddenFigure
          label={copy.amount}
          value={
            secrets && `${formatCompact(secrets.amount, order.sell.decimals)} ${order.sell.symbol}`
          }
          full={
            secrets && `${formatAmount(secrets.amount, order.sell.decimals)} ${order.sell.symbol}`
          }
        />
        <HiddenFigure
          label={copy.price}
          value={secrets && `${formatPrice(secrets.limitPrice)} ${quote.symbol}`}
        />
        <HiddenFigure
          label={copy.state}
          value={secrets && (secrets.filled ? copy.filled : copy.waiting)}
        />
      </dl>
      {secrets?.filled && <p className="text-sm text-muted-foreground">{copy.filledHint}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {!row.ended && !secrets?.filled && (
          <Button size="chip" variant="outline" disabled={busy} onClick={() => row.tryNow.start()}>
            {row.tryNow.working ? row.tryNow.label : copy.tryNow}
          </Button>
        )}
        <Button size="chip" variant="ghost" disabled={busy} onClick={() => row.cancel.start()}>
          {row.cancel.working ? row.cancel.label : copy.close}
        </Button>
      </div>
    </li>
  );
}
