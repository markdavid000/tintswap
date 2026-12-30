import { EyeClosedIcon } from "@/components/ui/icons";
import { PRICE_DECIMALS } from "@/config/tokens";
import { formatMoney } from "@/lib/amount";
import { portfolioCopy } from "../copy";
import type { PortfolioHoldings } from "../hooks/use-holdings";
import { LoadFailed } from "./holdings-status";
import { RevealButton } from "./reveal-button";

const copy = portfolioCopy.overview;

export function TotalValue({ holdings }: { holdings: PortfolioHoldings }) {
  return (
    <section aria-label={copy.total} className="flex flex-col gap-2">
      <h2 className="text-base font-semibold text-muted-foreground">{copy.total}</h2>
      {holdings.status === "loading" && (
        <div
          aria-busy
          className="h-12 w-56 animate-pulse rounded-full bg-surface-2 motion-reduce:animate-none"
        />
      )}
      {holdings.status === "failed" && <LoadFailed retry={holdings.retry} />}
      {holdings.status === "ready" && (
        <>
          <p className="font-heading text-5xl font-semibold tracking-tight tabular-nums">
            {formatMoney(holdings.holdings.total, PRICE_DECIMALS, holdings.symbol)}
          </p>
          {holdings.sealed && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-hidden-soft py-1 pr-1 pl-3 text-sm font-semibold text-hidden">
                <EyeClosedIcon className="icon-tinted size-4" />
                {copy.hiddenChip}
                <RevealButton sealed={holdings.sealed} />
              </span>
              <span className="text-sm text-muted-foreground">
                {copy.hiddenNote(holdings.holdings.sealedCount)}
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
