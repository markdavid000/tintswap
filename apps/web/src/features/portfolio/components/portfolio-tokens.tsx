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
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-hidden-soft py-1 pr-1 pl-3 text-[15px] font-semibold text-hidden sm:text-base">
          <EyeClosedIcon className="icon-tinted size-4" />
          {portfolioCopy.overview.hiddenChip}
          <RevealButton sealed={holdings.sealed} />
        </span>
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
