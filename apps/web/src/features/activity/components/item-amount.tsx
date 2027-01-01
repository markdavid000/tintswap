import { cn } from "cn";
import { Tint } from "@/components/shared/tint";
import { formatAmount, formatCompact } from "@/lib/amount";
import { activityCopy } from "../copy";
import type { ItemAmount as ItemAmountData } from "../lib/describe";
import type { LocalValue } from "../lib/value";

const copy = activityCopy.amounts;

interface ItemAmountProps {
  amount: ItemAmountData;
  value: LocalValue | null;
  size?: "md" | "lg";
  className?: string;
}

function signOf(direction: "in" | "out" | "none") {
  if (direction === "in") return copy.plus;
  if (direction === "out") return copy.minus;
  return "";
}

export function ItemAmount({ amount, value, size = "md", className }: ItemAmountProps) {
  const full = size === "lg";
  const main = full ? "text-2xl font-semibold" : "text-base font-semibold";
  if (amount.kind === "hidden") {
    return (
      <span className={cn("flex min-w-0 flex-col", className)}>
        <span className={cn("truncate", main)}>{amount.label}</span>
        <Tint sealed className={"text-sm text-muted-foreground"}>
          {copy.hidden}
        </Tint>
      </span>
    );
  }
  if (amount.kind === "label") {
    return <span className={cn("truncate", main, className)}>{amount.label}</span>;
  }
  const sign = signOf(amount.direction);
  const exact = copy.amount(sign, formatAmount(amount.amount, amount.decimals), amount.symbol);
  const shown = full
    ? exact
    : copy.amount(sign, formatCompact(amount.amount, amount.decimals), amount.symbol);
  return (
    <span className={cn("flex min-w-0 flex-col", className)}>
      <span title={full ? undefined : exact} className={cn("truncate tabular-nums", main)}>
        {shown}
      </span>
      {value && (
        <span
          title={full ? undefined : value.full}
          className={"text-sm text-muted-foreground tabular-nums"}
        >
          {full ? value.full : value.short}
        </span>
      )}
    </span>
  );
}
