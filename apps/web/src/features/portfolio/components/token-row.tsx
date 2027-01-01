import { cn } from "cn";
import { Tint } from "@/components/shared/tint";
import { TokenIcon } from "@/components/shared/token-icon";
import { PRICE_DECIMALS } from "@/config/tokens";
import { formatAmount, formatCompact, formatCompactMoney, formatMoney } from "@/lib/amount";
import { portfolioCopy } from "../copy";
import type { Holding } from "../lib/holdings";
import { ShareBar } from "./share-bar";

const copy = portfolioCopy.tokens;

const tokenCell =
  "px-4 text-right tabular-nums sm:h-[72px] max-sm:flex max-sm:items-center max-sm:justify-between max-sm:px-0 max-sm:py-1.5 max-sm:before:font-normal max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]";

function Money({ value, symbol }: { value: bigint | null; symbol: string }) {
  if (value === null) return portfolioCopy.noPrice;
  return (
    <span title={formatMoney(value, PRICE_DECIMALS, symbol)}>
      {formatCompactMoney(value, PRICE_DECIMALS, symbol)}
    </span>
  );
}

function Balance({ amount, decimals }: { amount: bigint; decimals: number }) {
  return (
    <span title={formatAmount(amount, decimals, decimals)}>{formatCompact(amount, decimals)}</span>
  );
}

interface TokenRowProps {
  row: Holding;
  symbol: string;
  collapsed?: boolean;
}

export function TokenRow({ row, symbol, collapsed }: TokenRowProps) {
  const { token } = row;
  const folding = collapsed !== undefined;
  return (
    <tr
      data-state={folding ? (collapsed ? "closed" : "open") : undefined}
      aria-hidden={collapsed || undefined}
      inert={collapsed}
      className={cn(
        folding &&
          "transition-[opacity,translate,display] transition-discrete duration-300 ease-(--ease-out-soft) data-[state=closed]:hidden data-[state=closed]:-translate-y-1 data-[state=closed]:opacity-0 motion-reduce:transition-none starting:-translate-y-1 starting:opacity-0",
        "hover:bg-surface-2 max-sm:mb-2 max-sm:block max-sm:rounded-[18px] max-sm:bg-surface-2/60 max-sm:p-4 max-sm:hover:bg-surface-2/60 sm:[&>*:first-child]:rounded-l-[16px] sm:[&>*:last-child]:rounded-r-[16px]"
      )}
    >
      <th
        scope="row"
        className="px-4 text-left font-normal max-sm:block max-sm:px-0 max-sm:pb-2 sm:h-[72px]"
      >
        <span className="flex items-center gap-3">
          <TokenIcon token={token} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold">{token.name}</span>
            {token.name !== token.symbol && (
              <span className="block truncate text-sm text-muted-foreground">{token.symbol}</span>
            )}
          </span>
        </span>
      </th>
      <td data-label={copy.price} className={tokenCell}>
        <Money value={row.price} symbol={symbol} />
      </td>
      <td data-label={copy.visible} className={tokenCell}>
        <Balance amount={row.visible} decimals={token.decimals} />
      </td>
      <td data-label={copy.hidden} className={tokenCell}>
        <Tint sealed={row.sealed}>
          {row.hidden === null ? null : <Balance amount={row.hidden} decimals={token.decimals} />}
        </Tint>
      </td>
      <td data-label={copy.value} className={`${tokenCell} font-semibold`}>
        <Tint sealed={row.sealed}>
          <Money value={row.value} symbol={symbol} />
        </Tint>
      </td>
      <td data-label={copy.share} className={tokenCell}>
        <Tint sealed={row.sealed}>
          {row.share === null ? null : <ShareBar share={row.share} />}
        </Tint>
      </td>
    </tr>
  );
}
