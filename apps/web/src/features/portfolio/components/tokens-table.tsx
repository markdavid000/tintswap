import { portfolioCopy } from "../copy";
import type { RevealControl } from "../hooks/use-holdings";
import type { Holding } from "../lib/holdings";
import { RevealButton } from "./reveal-button";
import { TokenRow } from "./token-row";

const copy = portfolioCopy.tokens;

const head = "px-3 pb-2 text-right text-xs font-semibold text-muted-foreground";

function Columns() {
  return (
    <colgroup>
      <col className="w-[28%]" />
      <col className="w-[13%]" />
      <col className="w-[15%]" />
      <col className="w-[16%]" />
      <col className="w-[15%]" />
      <col className="w-[13%]" />
    </colgroup>
  );
}

interface TokensTableProps {
  label: string;
  rows: readonly Holding[];
  symbol: string;
  sealed: RevealControl | null;
  withHead: boolean;
}

export function TokensTable({ label, rows, symbol, sealed, withHead }: TokensTableProps) {
  return (
    <table aria-label={label} className="w-full border-separate border-spacing-0 sm:table-fixed">
      <Columns />
      {withHead && (
        <thead className="max-sm:hidden">
          <tr>
            <th scope="col" className={`${head} text-left`}>
              {copy.token}
            </th>
            <th scope="col" className={head}>
              {copy.price}
            </th>
            <th scope="col" className={head}>
              {copy.visible}
            </th>
            <th scope="col" className={head}>
              <span className="inline-flex items-center gap-2">
                {copy.hidden}
                {sealed && <RevealButton sealed={sealed} />}
              </span>
            </th>
            <th scope="col" className={head}>
              {copy.value}
            </th>
            <th scope="col" className={head}>
              {copy.allocation}
            </th>
          </tr>
        </thead>
      )}
      <tbody className="max-sm:block">
        {rows.map((row) => (
          <TokenRow key={row.token.key} row={row} symbol={symbol} />
        ))}
      </tbody>
    </table>
  );
}
