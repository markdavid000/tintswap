import Link from "next/link";
import { ActivityRow } from "@/components/shared/activity-row";
import { sharedCopy } from "@/components/shared/copy";
import type { RecentActivity as RecentActivityState } from "@/hooks/use-recent-activity";
import type { Activity } from "@/lib/activity";
import { portfolioCopy } from "../copy";
import { LoadFailed, LoadingRows, viewAll } from "./holdings-status";

const copy = portfolioCopy.overview;

interface RecentActivityProps {
  activity: RecentActivityState;
  recent: readonly Activity[];
}

export function RecentActivity({ activity, recent }: RecentActivityProps) {
  return (
    <section aria-label={copy.recentActivity} className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-2">
        <h2 className="text-xl font-semibold">{copy.recentActivity}</h2>
        <Link href="/portfolio/activity" className={viewAll}>
          {copy.viewAll}
        </Link>
      </div>
      {activity.status === "loading" && <LoadingRows rows={3} />}
      {activity.status === "failed" && (
        <LoadFailed retry={activity.retry} message={sharedCopy.activity.failed} />
      )}
      {activity.status === "ready" && recent.length === 0 && (
        <p className="rounded-[18px] bg-surface-2 px-4 py-6 text-center text-sm text-muted-foreground">
          {sharedCopy.activity.empty}
        </p>
      )}
      {activity.status === "ready" && recent.length > 0 && (
        <ul>
          {recent.map((entry) => (
            <ActivityRow
              key={`${entry.kind}:${entry.hash}`}
              entry={entry}
              now={activity.checkedAt}
              size="md"
            />
          ))}
        </ul>
      )}
    </section>
  );
}
