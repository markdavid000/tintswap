import { cn } from "cn";
import { useId } from "react";
import type { AppToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import { ordersCopy } from "../copy";
import { BalanceLine } from "./balance-line";
import { TokenButton } from "./token-button";

type AmountEntry =
  | { kind: "input"; text: string; onType: (text: string) => void }
  | { kind: "output"; shown: string; full: string | null };

interface AmountFieldProps {
  label: string;
  token: AppToken | null;
  entry: AmountEntry;
  pickLabel?: string;
  onPick: () => void;
  balance?: HiddenBalance;
}

export function AmountField({ label, token, entry, pickLabel, onPick, balance }: AmountFieldProps) {
  const inputId = useId();
  const output = entry.kind === "output";
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-[20px] p-4 transition-colors",
        output
          ? "bg-surface-2"
          : "border border-border bg-surface focus-within:border-foreground/15"
      )}
    >
      <div className="flex h-8 items-center">
        <label htmlFor={inputId} className="text-sm font-semibold text-muted-foreground">
          {label}
        </label>
      </div>
      <div className="flex items-center gap-3">
        {entry.kind === "input" ? (
          <input
            id={inputId}
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="0"
            value={entry.text}
            onChange={(event) => entry.onType(event.target.value.replace(",", "."))}
            aria-label={ordersCopy.amountLabel(label)}
            className="min-w-0 flex-1 bg-transparent text-4xl font-normal outline-none placeholder:text-faint-foreground"
          />
        ) : (
          <output
            id={inputId}
            aria-live="polite"
            aria-label={ordersCopy.amountLabel(label)}
            title={entry.full ?? undefined}
            className={cn(
              "min-w-0 flex-1 truncate text-4xl font-normal",
              entry.full === null && "text-faint-foreground"
            )}
          >
            {entry.shown}
          </output>
        )}
        <TokenButton token={token} label={pickLabel ?? ordersCopy.pickToken} onPick={onPick} />
      </div>
      <div className="flex h-6 items-center justify-end text-sm text-muted-foreground">
        {token && balance && <BalanceLine token={token} state={balance} />}
      </div>
    </div>
  );
}
