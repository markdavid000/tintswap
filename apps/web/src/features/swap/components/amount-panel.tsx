import { cn } from "cn";
import { useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { sharedCopy } from "@/components/shared/copy";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import type { SwapSide } from "../hooks/use-swap-card";
import { swapCopy } from "../copy";

interface AmountPanelProps {
  label: string;
  side: SwapSide;
  filled: boolean;
  onType: (text: string) => void;
  onPickToken: () => void;
  quickPicks?: { tokens: readonly AppToken[]; onPick: (token: AppToken) => void };
}

export function AmountPanel({
  label,
  side,
  filled,
  onType,
  onPickToken,
  quickPicks,
}: AmountPanelProps) {
  const inputId = useId();
  return (
    <div
      className={cn(
        "group/panel flex flex-col gap-2 rounded-[20px] p-4 transition-colors focus-within:border-foreground/15",
        filled ? "bg-surface-2" : "border border-border bg-surface"
      )}
    >
      <div className="flex h-8 items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold text-muted-foreground">
          {label}
        </label>
        {quickPicks && quickPicks.tokens.length > 0 && (
          <div role="group" aria-label={swapCopy.quickPicks} className="flex items-center gap-1.5">
            {quickPicks.tokens.map((token, index) => (
              <button
                key={token.key}
                type="button"
                title={token.symbol}
                aria-label={swapCopy.quickPick(token.name)}
                onClick={() => quickPicks.onPick(token)}
                style={{ transitionDelay: `${index * 35}ms` }}
                className="translate-y-1 cursor-pointer rounded-full opacity-0 transition-[opacity,translate,scale] duration-300 ease-(--ease-out-soft) group-focus-within/panel:translate-y-0 group-focus-within/panel:opacity-100 group-hover/panel:translate-y-0 group-hover/panel:opacity-100 hover:scale-110 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none"
              >
                <ChainTokenIcon token={token} size={22} />
              </button>
            ))}
          </div>
        )}
      </div>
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
