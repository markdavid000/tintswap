import { cn } from "cn";
import { TokenIcon } from "@/components/shared/token-icon";
import { developersCopy as copy } from "../copy";
import type { TokenEntry } from "../lib/directory";
import { AddressLine } from "./address-line";

const cell = "px-3 py-3 align-middle sm:px-4";
const heading = "px-3 py-3 text-left text-sm font-semibold text-muted-foreground sm:px-4";
const address = "flex-col items-start gap-0 sm:flex-row sm:items-center sm:gap-1";

interface TokenTableProps {
  entries: readonly TokenEntry[];
  caption: string;
  lead: string;
}

export function TokenTable({ entries, caption, lead }: TokenTableProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] text-muted-foreground sm:text-base">{lead}</p>
      <div className="overflow-x-auto rounded-[24px] bg-surface p-2 shadow-card">
        <table className="w-full border-collapse">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className={heading}>
                {copy.tokenColumns.token}
              </th>
              <th scope="col" className={heading}>
                {copy.tokenColumns.visible}
              </th>
              <th scope="col" className={heading}>
                {copy.tokenColumns.hidden}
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
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold text-foreground">{entry.token.symbol}</span>
                      <span className="text-sm text-muted-foreground">{entry.token.name}</span>
                    </span>
                  </span>
                </th>
                <td className={cell}>
                  <AddressLine
                    address={entry.visible}
                    name={copy.visibleLabel(entry.token.publicSymbol)}
                    className={address}
                  />
                </td>
                <td className={cell}>
                  <AddressLine
                    address={entry.hidden}
                    name={copy.hiddenLabel(entry.token.hiddenSymbol)}
                    className={address}
                  />
                </td>
                <td className={cn(cell, "hidden text-muted-foreground md:table-cell")}>
                  {entry.price}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
