"use client";

import Link from "next/link";
import { sharedCopy } from "@/components/shared/copy";
import { Button } from "@/components/ui/button";
import { activityCopy } from "../copy";
import { useLatestActivity } from "../hooks/use-latest-activity";
import { timeAgo } from "../lib/time";
import { ActivityDetails } from "./activity-details";
import { ItemAmount } from "./item-amount";
import { ItemTypeIcon } from "./item-type";

export function LatestActivity() {
  const latest = useLatestActivity();
  return (
    <section aria-label={activityCopy.recent} className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-2">
        <h2 className="text-xl font-semibold">{activityCopy.recent}</h2>
        <Link
          href="/portfolio/activity"
          className="rounded-full text-[15px] font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25 sm:text-base"
        >
          {activityCopy.viewAll}
        </Link>
      </div>
      {latest.status === "loading" && (
        <div aria-busy className="space-y-1">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="h-16 animate-pulse rounded-[16px] bg-surface-2 motion-reduce:animate-none"
            />
          ))}
        </div>
      )}
      {latest.retry && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[18px] bg-surface-2 px-4 py-4 text-[15px] text-muted-foreground sm:text-base"
        >
          {sharedCopy.activity.failed}
          <Button size="chip" variant="outline" onClick={latest.retry}>
            {sharedCopy.activity.retry}
          </Button>
        </div>
      )}
      {latest.status === "ready" && latest.lines.length === 0 && (
        <p className="rounded-[18px] bg-surface-2 px-4 py-6 text-center text-[15px] text-muted-foreground sm:text-base">
          {sharedCopy.activity.empty}
        </p>
      )}
      {latest.status === "ready" && latest.lines.length > 0 && (
        <ul>
          {latest.lines.map(({ item, view, value }) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => latest.select(item.id)}
                aria-label={activityCopy.openDetails(view.title)}
                className="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-[16px] px-2 py-2.5 text-left transition-colors outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25"
              >
                <ItemTypeIcon icon={view.icon} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-base font-semibold">{view.title}</span>
                  <span className="truncate text-sm text-muted-foreground">
                    {timeAgo(item.time, latest.now, activityCopy.justNow)}
                  </span>
                </span>
                <ItemAmount
                  amount={view.amount}
                  value={value}
                  className="max-w-[50%] items-end text-right"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ActivityDetails
        line={latest.selected}
        user={latest.address}
        prices={latest.prices}
        currency={latest.currency}
        onClose={() => latest.select(null)}
      />
    </section>
  );
}
