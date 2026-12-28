import { cn } from "cn";
import { useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { sharedCopy } from "@/components/shared/copy";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { SwapSide } from "../hooks/use-swap-card";
import { swapCopy } from "../copy";

interface AmountPanelProps {
  label: string;
  side: SwapSide;
  filled: boolean;
  onType: (text: string) => void;
  onPickToken: () => void;
}

export function AmountPanel({ label, side, filled, onType, onPickToken }: AmountPanelProps) {
  const inputId = useId();
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-[20px] p-4 transition-colors focus-within:border-foreground/15",
        filled ? "bg-surface-2 shadow-panel" : "border border-foreground/10 bg-surface shadow-panel"
      )}
    >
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
          value={side.text}
          onChange={(event) => onType(event.target.value.replace(",", "."))}
          aria-label={swapCopy.amountLabel(label)}
          className="min-w-0 flex-1 bg-transparent text-4xl font-normal outline-none placeholder:text-faint-foreground"
        />
        <button
          type="button"
          onClick={onPickToken}
          aria-label={swapCopy.pickToken(label)}
          className={cn(
            "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full pr-3 font-semibold transition-colors",
            side.token
              ? "border border-border bg-surface pl-1 shadow-panel hover:bg-surface-2"
              : "bg-accent pl-4 text-accent-foreground hover:bg-accent-hover"
          )}
        >
          {side.token && <ChainTokenIcon token={side.token} />}
          <span className="text-lg">{side.token ? side.token.symbol : sharedCopy.selectToken}</span>
          <ChevronDownIcon className="size-4" />
        </button>
      </div>
      <p className="h-5 text-sm text-muted-foreground">{side.value}</p>
    </div>
  );
}
