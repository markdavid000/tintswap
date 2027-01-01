import { EyeClosedIcon } from "@/components/ui/icons";
import { PRICE_DECIMALS } from "@/config/tokens";
import { InfoNote } from "@/components/shared/info-note";
import { formatCompactMoney, formatMoney } from "@/lib/amount";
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
          <p
            title={formatMoney(holdings.holdings.total, PRICE_DECIMALS, holdings.symbol)}
            className="font-heading text-5xl font-semibold tracking-tight tabular-nums"
          >
            {formatCompactMoney(holdings.holdings.total, PRICE_DECIMALS, holdings.symbol)}
          </p>
          {holdings.sealed && (
            <div className="flex flex-col items-start gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-hidden-soft py-1 pr-1 pl-3 text-[15px] font-semibold text-hidden sm:text-base">
                <EyeClosedIcon className="icon-tinted size-4" />
                {copy.hiddenChip}
                <RevealButton sealed={holdings.sealed} />
              </span>
              <InfoNote>{copy.hiddenNote(holdings.holdings.sealedCount)}</InfoNote>
            </div>
          )}
        </>
      )}
    </section>
  );
}
