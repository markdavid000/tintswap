"use client";

import { ChevronDownIcon, EyeClosedIcon } from "@/components/ui/icons";
import { portfolioCopy } from "../copy";
import { useHoldings } from "../hooks/use-holdings";
import { LoadFailed, LoadingRows, card } from "./holdings-status";
import { RevealButton } from "./reveal-button";
import { TokensTable } from "./tokens-table";

const copy = portfolioCopy.tokens;

export function PortfolioTokens() {
  const holdings = useHoldings();

  if (holdings.status === "loading") return <LoadingRows rows={6} className={`${card} p-3`} />;
  if (holdings.status === "failed") return <LoadFailed retry={holdings.retry} />;

  const { held, notHeld } = holdings.holdings;
  return (
    <section aria-label={copy.label} className={`${card} flex flex-col gap-2 p-2 sm:p-3`}>
      {holdings.sealed && (
        <div className="flex items-center justify-between gap-3 rounded-[18px] bg-hidden-soft px-4 py-3 text-sm font-semibold text-hidden sm:hidden">
          <span className="inline-flex items-center gap-2">
            <EyeClosedIcon className="icon-tinted size-4" />
            {copy.hidden}
          </span>
          <RevealButton sealed={holdings.sealed} />
        </div>
      )}
      {held.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">{copy.noTokens}</p>
      ) : (
        <TokensTable
          label={copy.label}
          rows={held}
          symbol={holdings.symbol}
          sealed={holdings.sealed}
          withHead
        />
      )}
      {notHeld.length > 0 && (
        <details className="group/held">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-[16px] px-3 py-3 font-semibold text-muted-foreground outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25 [&::-webkit-details-marker]:hidden">
            {copy.notHeld(notHeld.length)}
            <ChevronDownIcon className="size-4 transition-transform group-open/held:rotate-180" />
          </summary>
          <TokensTable
            label={copy.notHeld(notHeld.length)}
            rows={notHeld}
            symbol={holdings.symbol}
            sealed={null}
            withHead={false}
          />
        </details>
      )}
    </section>
  );
}
