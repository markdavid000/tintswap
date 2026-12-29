import { TokenIcon } from "@/components/shared/token-icon";
import { Button } from "@/components/ui/button";
import { formatAmount } from "@/lib/amount";
import { faucetCopy } from "../copy";
import type { FaucetRow as Row } from "../hooks/use-faucet";
import { waitParts } from "../lib/faucet";

interface FaucetRowProps {
  row: Row;
  disabled: boolean;
  onClaim: () => void;
}

function Status({ row, disabled, onClaim }: FaucetRowProps) {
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

export function FaucetRow(props: FaucetRowProps) {
  const { row } = props;
  return (
    <li className="flex items-center gap-3 px-2 py-2.5">
      <TokenIcon token={row.token} size={36} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold text-foreground">{row.token.name}</span>
        <span className="text-sm text-muted-foreground">
          {faucetCopy.amount(formatAmount(row.drop, row.token.publicDecimals), row.token.symbol)}
        </span>
      </div>
      <Status {...props} />
    </li>
  );
}
