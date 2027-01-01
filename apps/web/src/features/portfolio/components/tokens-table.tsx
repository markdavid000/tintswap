import { ChevronDownIcon } from "@/components/ui/icons";
import { cn } from "cn";
import { portfolioCopy } from "../copy";
import type { Holding } from "../lib/holdings";
import { TokenRow } from "./token-row";

const copy = portfolioCopy.tokens;

const head = "h-12 px-4 text-right align-middle text-sm font-semibold text-muted-foreground";

interface TokensTableProps {
  held: readonly Holding[];
  notHeld: readonly Holding[];
  symbol: string;
  showNotHeld: boolean;
  onToggleNotHeld: () => void;
}

export function TokensTable({
  held,
  notHeld,
  symbol,
  showNotHeld,
  onToggleNotHeld,
}: TokensTableProps) {
  return (
    <table
      aria-label={copy.label}
      className="w-full border-separate border-spacing-0 max-sm:block sm:table-fixed"
    >
      <colgroup>
        <col className="w-[26%]" />
        <col className="w-[14%]" />
        <col className="w-[15%]" />
        <col className="w-[15%]" />
        <col className="w-[14%]" />
        <col className="w-[16%]" />
      </colgroup>
      <thead className="max-sm:hidden">
        <tr>
          <th scope="col" className={cn(head, "text-left")}>
            {copy.token}
          </th>
          <th scope="col" className={head}>
            {copy.price}
          </th>
          <th scope="col" className={head}>
            {copy.visible}
          </th>
          <th scope="col" className={head}>
            {copy.hidden}
          </th>
          <th scope="col" className={head}>
            {copy.value}
          </th>
          <th scope="col" className={head} title={copy.shareHint}>
            {copy.share}
          </th>
        </tr>
      </thead>
      <tbody className="max-sm:block">
        {held.length === 0 && (
          <tr className="max-sm:block">
            <td
              colSpan={6}
              className="px-4 py-6 text-center text-[15px] text-muted-foreground max-sm:block sm:text-base"
            >
              {copy.noTokens}
            </td>
          </tr>
        )}
        {held.map((row) => (
          <TokenRow key={row.token.key} row={row} symbol={symbol} />
        ))}
      </tbody>
      {notHeld.length > 0 && (
        <tbody aria-label={copy.notHeld(notHeld.length)} className="max-sm:block">
          <tr className="max-sm:block">
            <td colSpan={6} className="pt-2 max-sm:block">
              <button
                type="button"
                aria-expanded={showNotHeld}
                onClick={onToggleNotHeld}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[16px] px-4 py-3 text-left text-base font-semibold text-muted-foreground outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25"
              >
                {copy.notHeld(notHeld.length)}
                <ChevronDownIcon
                  className={cn(
                    "size-4 transition-transform duration-300 ease-(--ease-out-soft) motion-reduce:transition-none",
                    showNotHeld && "rotate-180"
                  )}
                />
              </button>
            </td>
          </tr>
          {notHeld.map((row) => (
            <TokenRow key={row.token.key} row={row} symbol={symbol} collapsed={!showNotHeld} />
          ))}
        </tbody>
      )}
    </table>
  );
}
