import { AddressAvatar } from "@/components/shared/address-avatar";
import { activityCopy } from "../copy";
import type { ActivityLine } from "../hooks/use-activity-lines";
import { shortCounterparty } from "../lib/describe";
import { timeAgo } from "../lib/time";
import { ItemTokens } from "./item-icon";
import { ItemAmount } from "./item-amount";
import { ItemTypeIcon } from "./item-type";

const columns = activityCopy.columns;
const GRID =
  "sm:grid sm:grid-cols-[104px_minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,1.1fr)] sm:gap-4 sm:px-4";

interface ActivityTableProps {
  lines: readonly ActivityLine[];
  now: number;
  onSelect: (id: string) => void;
}

export function ActivityTable({ lines, now, onSelect }: ActivityTableProps) {
  return (
    <div className="rounded-[24px] bg-surface p-2 shadow-card">
      <div
        aria-hidden
        className={`hidden py-3 text-sm font-semibold text-muted-foreground ${GRID}`}
      >
        <span>{columns.time}</span>
        <span>{columns.type}</span>
        <span>{columns.amount}</span>
        <span>{columns.address}</span>
      </div>
      <ul className="flex flex-col">
        {lines.map(({ item, view, value }) => {
          const when = timeAgo(item.time, now, activityCopy.justNow);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                aria-label={activityCopy.openDetails(view.title)}
                className={`flex min-h-[72px] w-full cursor-pointer items-center gap-3 rounded-[16px] px-3 py-3 text-left transition-colors outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25 ${GRID}`}
              >
                <span className="hidden text-base text-foreground tabular-nums sm:block">
                  {when}
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <ItemTypeIcon icon={view.icon} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-base font-semibold">{view.title}</span>
                    <span className="truncate text-sm text-muted-foreground sm:hidden">{when}</span>
                  </span>
                </span>
                <span className="ml-auto flex min-w-0 items-center justify-end gap-2 text-right sm:ml-0 sm:justify-start sm:text-left">
                  <ItemTokens view={view} size={24} className="hidden sm:flex" />
                  <ItemAmount amount={view.amount} value={value} />
                </span>
                <span className="hidden min-w-0 items-center gap-2 text-base sm:flex">
                  {view.counterparty.kind === "address" && (
                    <AddressAvatar address={view.counterparty.value} className="size-6" />
                  )}
                  <span className="text-muted-foreground">{view.counterparty.label}</span>
                  <span className="truncate font-semibold tabular-nums">
                    {shortCounterparty(view.counterparty)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
