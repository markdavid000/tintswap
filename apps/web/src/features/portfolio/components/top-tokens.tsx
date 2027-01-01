import Link from "next/link";
import { Tint } from "@/components/shared/tint";
import { TokenIcon } from "@/components/shared/token-icon";
import { ButtonLink } from "@/components/ui/button";
import { PRICE_DECIMALS } from "@/config/tokens";
import { formatCompactMoney, formatMoney } from "@/lib/amount";
import { portfolioCopy } from "../copy";
import type { PortfolioHoldings } from "../hooks/use-holdings";
import type { Holding } from "../lib/holdings";
import { LoadFailed, LoadingRows, viewAll } from "./holdings-status";
import { ShareBar } from "./share-bar";

const copy = portfolioCopy.overview;

function Money({ value, symbol }: { value: bigint | null; symbol: string }) {
  if (value === null) return portfolioCopy.noPrice;
  return (
    <span title={formatMoney(value, PRICE_DECIMALS, symbol)}>
      {formatCompactMoney(value, PRICE_DECIMALS, symbol)}
    </span>
  );
}

function TopTokenRow({ row, symbol }: { row: Holding; symbol: string }) {
  return (
    <li className="flex items-center gap-3 rounded-[16px] px-2 py-2.5 hover:bg-surface-2">
      <TokenIcon token={row.token} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">{row.token.name}</span>
        <span className="block truncate text-sm text-muted-foreground tabular-nums">
          <Money value={row.price} symbol={symbol} />
        </span>
      </span>
      <span className="flex flex-col items-end text-right tabular-nums">
        <Tint sealed={row.sealed} className="text-base font-semibold">
          <Money value={row.value} symbol={symbol} />
        </Tint>
        <Tint sealed={row.sealed} className="text-sm text-muted-foreground">
          {row.share === null ? null : <ShareBar share={row.share} />}
        </Tint>
      </span>
    </li>
  );
}

interface TopTokensProps {
  holdings: PortfolioHoldings;
  top: readonly Holding[];
}

export function TopTokens({ holdings, top }: TopTokensProps) {
  return (
    <section aria-label={copy.topTokens} className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-2">
        <h2 className="text-xl font-semibold">{copy.topTokens}</h2>
        <Link href="/portfolio/tokens" className={viewAll}>
          {copy.viewAll}
        </Link>
      </div>
      {holdings.status === "loading" && <LoadingRows rows={3} />}
      {holdings.status === "failed" && <LoadFailed retry={holdings.retry} />}
      {holdings.status === "ready" && top.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-[18px] bg-surface-2 px-4 py-6 text-center text-[15px] text-muted-foreground sm:text-base">
          {copy.noTokens}
          <ButtonLink href="/faucet" size="chip" variant="outline">
            {copy.getTokens}
          </ButtonLink>
        </div>
      )}
      {holdings.status === "ready" && top.length > 0 && (
        <ul>
          {top.map((row) => (
            <TopTokenRow key={row.token.key} row={row} symbol={holdings.symbol} />
          ))}
        </ul>
      )}
    </section>
  );
}
