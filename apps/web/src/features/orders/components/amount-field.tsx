import { useId } from "react";
import type { AppToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import { ordersCopy } from "../copy";
import { BalanceLine } from "./balance-line";
import { TokenButton } from "./token-button";

interface AmountFieldProps {
  label: string;
  token: AppToken | null;
  text: string;
  onType: (text: string) => void;
  onPick: () => void;
  balance: HiddenBalance;
}

export function AmountField({ label, token, text, onType, onPick, balance }: AmountFieldProps) {
  const inputId = useId();
  return (
    <div className="flex flex-col gap-2 rounded-[20px] border border-border bg-surface p-4 transition-colors focus-within:border-foreground/15">
      <label htmlFor={inputId} className="text-sm font-semibold text-muted-foreground">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <input
          id={inputId}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          placeholder="0"
          value={text}
          onChange={(event) => onType(event.target.value.replace(",", "."))}
          aria-label={ordersCopy.amountLabel(label)}
          className="min-w-0 flex-1 bg-transparent text-4xl font-normal outline-none placeholder:text-faint-foreground"
        />
        <TokenButton token={token} label={ordersCopy.pickToken} onPick={onPick} />
      </div>
      <div className="flex h-6 items-center justify-end text-sm text-muted-foreground">
        {token && <BalanceLine token={token} state={balance} />}
      </div>
    </div>
  );
}
