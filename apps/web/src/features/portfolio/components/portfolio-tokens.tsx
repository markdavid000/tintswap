"use client";

import { EyeClosedIcon } from "@/components/ui/icons";
import { portfolioCopy } from "../copy";
import { usePortfolioTokens } from "../hooks/use-portfolio-tokens";
import { LoadFailed, LoadingRows, card } from "./holdings-status";
import { RevealButton } from "./reveal-button";
import { TokensTable } from "./tokens-table";

const copy = portfolioCopy.tokens;

export function PortfolioTokens() {
  const { holdings, showNotHeld, toggleNotHeld } = usePortfolioTokens();

  if (holdings.status === "loading") return <LoadingRows rows={6} className={`${card} p-3`} />;
  if (holdings.status === "failed") return <LoadFailed retry={holdings.retry} />;

  const { held, notHeld } = holdings.holdings;
  return (
    <section aria-label={copy.label} className={`${card} flex flex-col gap-2 p-2 sm:p-3`}>
      {holdings.sealed && (
        <div className="flex items-center justify-between gap-3 rounded-[18px] bg-hidden-soft px-4 py-3 text-[15px] text-hidden sm:text-base">
          <span className="inline-flex items-start gap-2.5">
            <EyeClosedIcon className="icon-tinted mt-0.5 size-5 shrink-0" />
            {copy.hiddenRow}
          </span>
          <RevealButton sealed={holdings.sealed} />
        </div>
      )}
      <TokensTable
        held={held}
        notHeld={notHeld}
        symbol={holdings.symbol}
        showNotHeld={showNotHeld}
        onToggleNotHeld={toggleNotHeld}
      />
    </section>
  );
}
