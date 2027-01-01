import { cn } from "cn";
import { TokenIcon } from "@/components/shared/token-icon";
import { developersCopy as copy } from "../copy";
import type { TokenEntry } from "../lib/directory";
import { AddressLine } from "./address-line";

const cell = "px-3 py-3 align-middle sm:px-4";
const heading = "px-3 py-3 text-left text-sm font-semibold text-muted-foreground sm:px-4";
const standard = "w-[72px] shrink-0 text-sm text-muted-foreground";

interface TokenTableProps {
  entries: readonly TokenEntry[];
  caption: string;
}

export function TokenTable({ entries, caption }: TokenTableProps) {
  return (
    <div className="overflow-x-auto overscroll-x-contain rounded-[24px] bg-surface p-2 shadow-card">
      <table className="w-full border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={heading}>
              {copy.tokenColumns.token}
            </th>
            <th scope="col" className={heading}>
              {copy.tokenColumns.addresses}
            </th>
            <th scope="col" className={cn(heading, "hidden md:table-cell")}>
              {copy.tokenColumns.price}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.token.key} className="border-t border-border">
              <th scope="row" className={cn(cell, "text-left font-normal")}>
                <span className="flex items-center gap-2 sm:gap-3">
                  <TokenIcon token={entry.token} size={28} />
                  <span className="flex min-w-0 flex-col items-start">
                    <span className="font-semibold whitespace-nowrap text-foreground">
                      {entry.token.symbol}
                    </span>
                    <span className="text-sm whitespace-nowrap text-muted-foreground">
                      {entry.token.name}
                    </span>
                    {!entry.token.supplied && (
                      <span className="mt-1 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-muted-foreground">
                        {copy.noSupply}
                      </span>
                    )}
                  </span>
                </span>
              </th>
              <td className={cell}>
                <span className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-2">
                    <span className={standard}>{copy.tokenColumns.visible}</span>
                    <AddressLine
                      address={entry.visible}
                      name={copy.visibleLabel(entry.token.publicSymbol)}
                      className="flex-1"
                    />
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={standard}>{copy.tokenColumns.hidden}</span>
                    <AddressLine
                      address={entry.hidden}
                      name={copy.hiddenLabel(entry.token.hiddenSymbol)}
                      className="flex-1"
                    />
                  </span>
                </span>
              </td>
              <td
                className={cn(cell, "hidden whitespace-nowrap text-muted-foreground md:table-cell")}
              >
                {entry.price}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
