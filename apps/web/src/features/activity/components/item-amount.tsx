import { cn } from "cn";
import { Tint } from "@/components/shared/tint";
import { formatAmount } from "@/lib/amount";
import { activityCopy } from "../copy";
import type { ItemAmount as ItemAmountData } from "../lib/describe";

const copy = activityCopy.amounts;

interface ItemAmountProps {
  amount: ItemAmountData;
  value: string | null;
  size?: "md" | "lg";
}

function signOf(direction: "in" | "out" | "none") {
  if (direction === "in") return copy.plus;
  if (direction === "out") return copy.minus;
  return "";
}

export function ItemAmount({ amount, value, size = "md" }: ItemAmountProps) {
  const main = size === "lg" ? "text-2xl font-semibold" : "text-sm font-semibold";
  const sub = size === "lg" ? "text-sm" : "text-xs";
  if (amount.kind === "hidden") {
    return (
      <span className="flex min-w-0 flex-col">
        <span className={cn("truncate", main)}>{amount.label}</span>
        <Tint sealed className={cn("text-muted-foreground", sub)}>
          {copy.hidden}
        </Tint>
      </span>
    );
  }
  if (amount.kind === "label") {
    return <span className={cn("truncate", main)}>{amount.label}</span>;
  }
  return (
    <span className="flex min-w-0 flex-col">
      <span className={cn("truncate tabular-nums", main)}>
        {copy.amount(
          signOf(amount.direction),
          formatAmount(amount.amount, amount.decimals),
          amount.symbol
        )}
      </span>
      {value && <span className={cn("text-muted-foreground tabular-nums", sub)}>{value}</span>}
    </span>
  );
}
