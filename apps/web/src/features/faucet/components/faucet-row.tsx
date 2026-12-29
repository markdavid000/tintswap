import { TokenIcon } from "@/components/shared/token-icon";
import { Button } from "@/components/ui/button";
import { EyeClosedIcon, EyeIcon } from "@/components/ui/icons";
import { formatAmount } from "@/lib/amount";
import { faucetCopy } from "../copy";
import type { FaucetMode, FaucetRow as Row } from "../hooks/use-faucet";
import { waitParts } from "../lib/faucet";

interface FaucetRowProps {
  row: Row;
  mode: FaucetMode;
  disabled: boolean;
  onClaim: () => void;
}

function Status({ row, disabled, onClaim }: Omit<FaucetRowProps, "mode">) {
  if (row.state.kind === "loading") {
    return (
      <span
        className="h-4 w-16 animate-pulse rounded-full bg-surface-3"
        aria-label={faucetCopy.loading}
      />
    );
  }
  if (row.state.kind === "waiting") {
    const { hours, minutes } = waitParts(row.state.seconds);
    return (
      <span className="text-sm text-muted-foreground">{faucetCopy.readyIn(hours, minutes)}</span>
    );
  }
  return (
    <Button
      variant="soft"
      size="chip"
      disabled={disabled}
      aria-label={faucetCopy.claimToken(row.token.name)}
      onClick={onClaim}
    >
      {row.busy ? faucetCopy.claiming : faucetCopy.claim}
    </Button>
  );
}

export function FaucetRow({ row, mode, disabled, onClaim }: FaucetRowProps) {
  const hidden = mode === "hidden";
  const amount = formatAmount(row.drop, row.token.publicDecimals);
  return (
    <li className="flex items-center gap-3 rounded-[18px] bg-surface p-3 shadow-tile">
      <TokenIcon token={row.token} size={36} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold text-foreground">{row.token.name}</span>
        <span
          key={mode}
          className="flex motion-swap items-center gap-1 text-sm text-muted-foreground"
        >
          {hidden ? (
            <EyeClosedIcon className="icon-tinted size-4" />
          ) : (
            <EyeIcon className="icon-tinted size-4" />
          )}
          {faucetCopy.amount(amount, hidden ? row.token.hiddenSymbol : row.token.publicSymbol)}
          <span className="sr-only">{hidden ? faucetCopy.hiddenTag : faucetCopy.visibleTag}</span>
        </span>
      </div>
      <Status row={row} disabled={disabled} onClaim={onClaim} />
    </li>
  );
}
