import { EyeClosedIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import { formatAmount, formatCompact } from "@/lib/amount";
import { ordersCopy } from "../copy";

export function BalanceLine({ token, state }: { token: AppToken; state: HiddenBalance }) {
  if (state.status === "none") return null;
  if (state.status === "loading") {
    return <span aria-hidden className="h-4 w-20 animate-pulse rounded-full bg-surface-3" />;
  }
  if (state.status === "failed") {
    return (
      <button
        type="button"
        onClick={state.retry}
        className="cursor-pointer font-semibold text-foreground hover:underline"
      >
        {ordersCopy.button.balanceFailed}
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
        {state.revealing ? ordersCopy.revealingBalance : ordersCopy.revealBalance}
      </button>
    );
  }
  return (
    <span title={ordersCopy.balance(formatAmount(state.amount, token.decimals), token.symbol)}>
      {ordersCopy.balance(formatCompact(state.amount, token.decimals), token.symbol)}
    </span>
  );
}
