import { Tint } from "@/components/shared/tint";
import { TokenIcon } from "@/components/shared/token-icon";
import { PRICE_DECIMALS } from "@/config/tokens";
import { formatAmount, formatMoney } from "@/lib/amount";
import { portfolioCopy } from "../copy";
import { type Holding, formatShare } from "../lib/holdings";

const copy = portfolioCopy.tokens;

const cell =
  "px-3 py-3 text-right tabular-nums max-sm:flex max-sm:items-center max-sm:justify-between max-sm:px-0 max-sm:py-1 max-sm:text-sm max-sm:before:font-normal max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]";

export function TokenRow({ row, symbol }: { row: Holding; symbol: string }) {
  const { token } = row;
  return (
    <tr className="hover:bg-surface-2 max-sm:mb-2 max-sm:block max-sm:rounded-[18px] max-sm:bg-surface-2/60 max-sm:p-4 max-sm:hover:bg-surface-2/60 sm:[&>td:first-child]:rounded-l-[16px] sm:[&>td:last-child]:rounded-r-[16px]">
      <th
        scope="row"
        className="px-3 py-3 text-left font-normal max-sm:block max-sm:px-0 max-sm:pt-0 max-sm:pb-2"
      >
        <span className="flex items-center gap-3">
          <TokenIcon token={token} size={32} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{token.name}</span>
            {token.name !== token.symbol && (
              <span className="block truncate text-sm text-muted-foreground">{token.symbol}</span>
            )}
          </span>
        </span>
      </th>
      <td data-label={copy.price} className={cell}>
        {row.price === null
          ? portfolioCopy.noPrice
          : formatMoney(row.price, PRICE_DECIMALS, symbol)}
      </td>
      <td data-label={copy.visible} className={cell}>
        {formatAmount(row.visible, token.decimals)}
      </td>
      <td data-label={copy.hidden} className={cell}>
        <Tint sealed={row.sealed}>
          {row.hidden === null ? null : formatAmount(row.hidden, token.decimals)}
        </Tint>
      </td>
      <td data-label={copy.value} className={`${cell} font-semibold`}>
        <Tint sealed={row.sealed}>
          {row.value === null
            ? portfolioCopy.noPrice
            : formatMoney(row.value, PRICE_DECIMALS, symbol)}
        </Tint>
      </td>
      <td data-label={copy.allocation} className={cell}>
        <Tint sealed={row.sealed}>{row.share === null ? null : formatShare(row.share)}</Tint>
      </td>
    </tr>
  );
}
