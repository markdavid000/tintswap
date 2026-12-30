import { TokenIcon } from "@/components/shared/token-icon";
import { CheckCircleIcon, EyeClosedIcon, EyeIcon } from "@/components/ui/icons";
import { formatAmount } from "@/lib/amount";
import { faucetCopy } from "../copy";
import type { FaucetMode, FaucetRow } from "../hooks/use-faucet";
import { waitParts } from "../lib/faucet";

interface TokenCardProps {
  row: FaucetRow;
  mode: FaucetMode;
  locked: boolean;
  onToggle: () => void;
}

function Marker({ row }: { row: FaucetRow }) {
  if (row.state.kind === "loading") {
    return (
      <span
        className="h-4 w-14 animate-pulse rounded-full bg-surface-3"
        aria-label={faucetCopy.loading}
      />
    );
  }
  if (row.state.kind === "waiting") {
    const { hours, minutes } = waitParts(row.state.seconds);
    return (
      <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-muted-foreground">
        {faucetCopy.readyIn(hours, minutes)}
      </span>
    );
  }
  return row.selected ? (
    <CheckCircleIcon className="size-6 motion-pop text-accent" />
  ) : (
    <span
      aria-hidden
      className="size-[22px] rounded-full border-[1.5px] border-foreground/25 transition-colors group-hover:border-foreground/50"
    />
  );
}

export function TokenCard({ row, mode, locked, onToggle }: TokenCardProps) {
  const hidden = mode === "hidden";
  const waiting = row.state.kind !== "ready";
  const amount = formatAmount(row.drop, row.token.publicDecimals);
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={row.selected}
        aria-label={faucetCopy.pick(row.token.name)}
        disabled={locked || waiting}
        onClick={onToggle}
        className="group relative flex h-full w-full cursor-pointer flex-col gap-4 rounded-[20px] bg-surface p-4 text-left shadow-tile transition-[background-color,box-shadow] duration-200 hover:not-disabled:shadow-card focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none disabled:cursor-default aria-checked:bg-accent-soft"
      >
        <span className="flex items-start justify-between gap-3">
          <span className="relative w-fit data-[waiting=true]:opacity-45" data-waiting={waiting}>
            <TokenIcon token={row.token} size={36} />
            <span className="absolute -right-1.5 -bottom-1 flex size-5 items-center justify-center rounded-full bg-surface shadow-token">
              {hidden ? (
                <EyeClosedIcon className="icon-tinted size-3.5" />
              ) : (
                <EyeIcon className="icon-tinted size-3.5" />
              )}
            </span>
          </span>
          <Marker row={row} />
        </span>
        <span
          className="flex min-w-0 flex-col data-[waiting=true]:opacity-45"
          data-waiting={waiting}
        >
          <span className="truncate font-semibold text-foreground">{row.token.name}</span>
          <span key={mode} className="motion-swap truncate text-sm text-muted-foreground">
            {faucetCopy.perDay(amount, hidden ? row.token.hiddenSymbol : row.token.publicSymbol)}
            <span className="sr-only">{hidden ? faucetCopy.hiddenTag : faucetCopy.visibleTag}</span>
          </span>
        </span>
      </button>
    </li>
  );
}
