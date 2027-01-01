import { ActivityRow } from "@/components/shared/activity-row";
import { sharedCopy } from "@/components/shared/copy";
import { Button, ButtonLink } from "@/components/ui/button";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import type { Activity } from "@/lib/activity";
import { privacyCopy } from "../copy";
import { publicDetail } from "../lib/public-detail";

const copy = privacyCopy.record;
const card = "rounded-[24px] bg-surface p-2 shadow-card";

interface PublicRecordProps {
  activity: RecentActivity;
  record: readonly Activity[];
  hasMore: boolean;
}

export function PublicRecord({ activity, record, hasMore }: PublicRecordProps) {
  return (
    <section aria-label={copy.title} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 px-2">
        <h2 className="text-xl font-semibold">{copy.title}</h2>
        <p className="text-sm text-muted-foreground">{copy.intro}</p>
      </div>
      {activity.status === "loading" && (
        <div aria-busy className={`${card} space-y-1 p-3`}>
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="h-12 animate-pulse rounded-[16px] bg-surface-2 motion-reduce:animate-none"
            />
          ))}
        </div>
      )}
      {activity.status === "failed" && (
        <div
          role="alert"
          className={`${card} flex items-center justify-between gap-3 px-5 py-5 text-sm text-muted-foreground`}
        >
          {sharedCopy.activity.failed}
          <Button size="chip" variant="outline" onClick={activity.retry}>
            {sharedCopy.activity.retry}
          </Button>
        </div>
      )}
      {activity.status === "ready" && record.length === 0 && (
        <p className={`${card} px-5 py-6 text-center text-sm text-muted-foreground`}>
          {sharedCopy.activity.empty}
        </p>
      )}
      {activity.status === "ready" && record.length > 0 && (
        <div className={card}>
          <ul>
            {record.map((entry) => (
              <ActivityRow
                key={`${entry.kind}:${entry.hash}`}
                entry={entry}
                now={activity.checkedAt}
                detail={publicDetail(entry)}
              />
            ))}
          </ul>
          {hasMore && (
            <div className="flex justify-center px-2 pt-1 pb-2">
              <ButtonLink href="/portfolio/activity" size="chip" variant="ghost">
                {copy.seeAll}
              </ButtonLink>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
