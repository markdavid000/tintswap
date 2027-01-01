"use client";

import type { Address } from "viem";
import { Button } from "@/components/ui/button";
import { formatAmount, formatCompact } from "@/lib/amount";
import { useOrderRow } from "../hooks/use-order-row";
import { formatPrice, invertPrice, PRICE_DECIMALS } from "../lib/terms";
import { relativeTime } from "../lib/time";
import type { Direction, OpenOrder } from "../types";
import { ordersCopy } from "../copy";
import { HiddenFigure } from "./hidden-figure";
import { PairTitle } from "./pair-title";
import { RevealControl } from "./reveal-control";

const copy = ordersCopy.limit;
const ONE = 10n ** BigInt(PRICE_DECIMALS);

function priceLine(rate: bigint, { sell, buy }: Direction) {
  return rate >= ONE
    ? copy.rate(sell.symbol, formatPrice(rate), buy.symbol)
    : copy.rate(buy.symbol, formatPrice(invertPrice(rate)), sell.symbol);
}

export function OrderRow({ orders, order }: { orders: Address; order: OpenOrder }) {
  const row = useOrderRow(orders, order);
  const secrets = row.secrets.status === "revealed" ? row.secrets : null;
  const busy = row.tryNow.working || row.cancel.working;
  let timing = "";
  if (row.ended) timing = copy.ended;
  else if (row.now > 0n) timing = copy.endsAt(relativeTime(order.expiresAt, row.now));

  return (
    <li className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-4">
      <div className="flex items-center gap-3">
        <PairTitle tokenA={order.tokenA} tokenB={order.tokenB} direction={secrets} meta={timing} />
        <RevealControl secrets={row.secrets} />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <HiddenFigure
          label={copy.amount}
          value={
            secrets &&
            ordersCopy.amount(
              formatCompact(secrets.amount, secrets.sell.decimals),
              secrets.sell.symbol
            )
          }
          full={
            secrets &&
            ordersCopy.amount(
              formatAmount(secrets.amount, secrets.sell.decimals),
              secrets.sell.symbol
            )
          }
        />
        <HiddenFigure
          label={copy.price}
          value={secrets && priceLine(secrets.rate, secrets)}
          full={secrets && priceLine(secrets.rate, secrets)}
        />
        <HiddenFigure
          label={copy.state}
          value={secrets && (secrets.filled ? copy.filled : copy.waiting)}
        />
      </dl>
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
