import { cn } from "cn";
import Image from "next/image";
import { activityTitle, timeAgo } from "@/components/shared/activity-row";
import { sharedCopy } from "@/components/shared/copy";
import { InfoTip } from "@/components/shared/info-tip";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button, ButtonLink } from "@/components/ui/button";
import { ArrowRightUpIcon, EyeClosedIcon, EyeIcon } from "@/components/ui/icons";
import { explorerReceiptUrl } from "@/config/chain";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import type { Activity } from "@/lib/activity";
import { privacyCopy } from "../copy";
import { publicView } from "../lib/public-view";

const copy = privacyCopy.activity;
const card = "rounded-[24px] bg-surface p-2 shadow-card";
const grid = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-3";

function Icons({ entry }: { entry: Activity }) {
  if (entry.kind === "bnb") {
    return (
      <Image
        unoptimized
        src="/tokens/bnb.svg"
        alt=""
        width={28}
        height={28}
        className="rounded-full"
      />
    );
  }
  const shown = entry.tokens.slice(0, 2);
  return (
    <span className="relative flex h-7 w-9 shrink-0 items-center">
      {shown.map((token, index) => (
        <TokenIcon
          key={token.key}
          token={token}
          size={shown.length === 1 ? 28 : 22}
          className={cn(index === 1 && "absolute right-0 bottom-0 ring-2 ring-surface")}
        />
      ))}
    </span>
  );
}

function PublicRow({ entry, now }: { entry: Activity; now: number }) {
  const title = activityTitle(entry);
  const view = publicView(entry);
  const chip = view.hidden ? copy.hiddenLabel(view.full) : copy.publicLabel(view.full);
  return (
    <li>
      <a
        href={explorerReceiptUrl(entry.hash)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${title}. ${chip}. ${sharedCopy.activity.view}`}
        className={cn(
          grid,
          "group/row rounded-[16px] py-3 transition-colors outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25"
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icons entry={entry} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{title}</span>
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              {timeAgo(entry.time, now)}
              <ArrowRightUpIcon className="size-3.5 transition-transform group-hover/row:translate-x-0.5 group-hover/row:-translate-y-0.5" />
            </span>
          </span>
        </span>
        <span className="flex min-w-0 flex-col items-end gap-1 text-right">
          <span
            title={view.full}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap",
              view.hidden ? "bg-hidden-soft text-hidden" : "bg-surface-3 text-foreground"
            )}
          >
            {view.hidden ? (
              <EyeClosedIcon className="icon-tinted size-4 shrink-0" />
            ) : (
              <EyeIcon className="size-4 shrink-0" />
            )}
            {view.label}
          </span>
          {view.note && (
            <span className="max-w-[180px] truncate text-sm text-muted-foreground sm:max-w-[260px]">
              {view.note}
            </span>
          )}
        </span>
      </a>
    </li>
  );
}

interface PublicActivityProps {
  activity: RecentActivity;
  record: readonly Activity[];
  hasMore: boolean;
}

export function PublicActivity({ activity, record, hasMore }: PublicActivityProps) {
  return (
    <div className="flex flex-col gap-4">
      {activity.status === "loading" && (
        <div aria-busy className={cn(card, "space-y-1 p-3")}>
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-[16px] bg-surface-2 motion-reduce:animate-none"
            />
          ))}
        </div>
      )}
      {activity.status === "failed" && (
        <div
          role="alert"
          className={cn(
            card,
            "flex items-center justify-between gap-3 px-5 py-5 text-base text-muted-foreground"
          )}
        >
          {sharedCopy.activity.failed}
          <Button size="chip" variant="outline" onClick={activity.retry}>
            {sharedCopy.activity.retry}
          </Button>
        </div>
      )}
      {activity.status === "ready" && record.length === 0 && (
        <p className={cn(card, "px-5 py-8 text-center text-base text-muted-foreground")}>
          {sharedCopy.activity.empty}
        </p>
      )}
      {activity.status === "ready" && record.length > 0 && (
        <div className={card}>
          <div className={cn(grid, "pt-3 pb-2 text-sm font-semibold text-muted-foreground")}>
            <span>{copy.action}</span>
            <span className="flex items-center justify-end gap-1">
              {copy.everyone}
              <InfoTip label={copy.about} className="-my-1.5">
                <span className="flex flex-col gap-2">
                  <span>{copy.note}</span>
                  <span>{copy.publicNote}</span>
                </span>
              </InfoTip>
            </span>
          </div>
          <ul className="flex flex-col gap-1">
            {record.map((entry) => (
              <PublicRow
                key={`${entry.kind}:${entry.hash}`}
                entry={entry}
                now={activity.checkedAt}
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
    </div>
  );
}
