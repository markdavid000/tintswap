import { cn } from "cn";
import { useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { sharedCopy } from "@/components/shared/copy";
import { ChevronDownIcon, EyeClosedIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import { formatAmount } from "@/lib/amount";
import type { SwapSide } from "../hooks/use-swap-card";
import { swapCopy } from "../copy";

interface AmountPanelProps {
  label: string;
  side: SwapSide;
  filled: boolean;
  onType: (text: string) => void;
  onPickToken: () => void;
  quickPicks?: { tokens: readonly AppToken[]; onPick: (token: AppToken) => void };
  balance?: { state: HiddenBalance; onShare: (percent: number) => void };
}

const SHARES = [25, 50, 75, 100] as const;

const reveal =
  "translate-y-1 opacity-0 transition-[opacity,translate,scale] duration-300 ease-(--ease-out-soft) group-focus-within/panel:translate-y-0 group-focus-within/panel:opacity-100 group-hover/panel:translate-y-0 group-hover/panel:opacity-100";

function ShareRow({ onShare }: { onShare: (percent: number) => void }) {
  return (
    <div role="group" aria-label={swapCopy.shares} className="flex items-center gap-1.5">
      {SHARES.map((percent, index) => (
        <button
          key={percent}
          type="button"
          onClick={() => onShare(percent)}
          style={{ transitionDelay: `${index * 35}ms` }}
          className={cn(
            reveal,
            "cursor-pointer rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:scale-105 hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none"
          )}
        >
          {percent === 100 ? swapCopy.max : `${percent}%`}
        </button>
      ))}
    </div>
  );
}

function BalanceLine({ token, state }: { token: AppToken; state: HiddenBalance }) {
  if (state.status === "none") return null;
  if (state.status === "loading") {
    return (
      <span
        aria-label={swapCopy.balanceLabel}
        className="h-4 w-20 animate-pulse rounded-full bg-surface-3"
      />
    );
  }
  if (state.status === "failed") {
    return (
      <button
        type="button"
        onClick={state.retry}
        className="cursor-pointer font-semibold text-foreground hover:underline"
      >
        {swapCopy.balanceFailed}
      </button>
    );
  }
  if (state.status === "sealed") {
    return (
      <button
        type="button"
        onClick={state.reveal}
        disabled={state.revealing}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface-3 px-2.5 py-0.5 font-semibold text-foreground transition-colors hover:bg-border disabled:cursor-default disabled:opacity-60"
      >
        <EyeClosedIcon className="icon-tinted size-3.5" />
        {state.revealing ? swapCopy.revealingBalance : swapCopy.revealBalance}
      </button>
    );
  }
  return (
    <span>
      <span className="sr-only">{swapCopy.balanceLabel}</span>
      {swapCopy.balance(formatAmount(state.amount, token.decimals), token.symbol)}
    </span>
  );
}

export function AmountPanel({
  label,
  side,
  filled,
  onType,
  onPickToken,
  quickPicks,
  balance,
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
                className={cn(
                  reveal,
                  "cursor-pointer rounded-full hover:scale-110 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none"
                )}
              >
                <ChainTokenIcon token={token} size={22} />
              </button>
            ))}
          </div>
        )}
        {balance?.state.status === "revealed" && <ShareRow onShare={balance.onShare} />}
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
      <div className="flex h-6 items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>{side.value}</p>
        {balance && side.token && <BalanceLine token={side.token} state={balance.state} />}
      </div>
    </div>
  );
}
