"use client";

import type { ReactNode } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { InfoTip } from "@/components/shared/info-tip";
import { Button, ButtonLink } from "@/components/ui/button";
import { ReceiveIcon } from "@/components/ui/icons";
import { activityCopy } from "../copy";
import { useActivityPage } from "../hooks/use-activity-page";
import { ActivityDetails } from "./activity-details";
import { ActivityFilters } from "./activity-filters";
import { ActivityPages } from "./activity-pages";
import { ActivityTable } from "./activity-table";

const card = "rounded-[24px] bg-surface p-2 shadow-card";

function Skeleton() {
  return (
    <div aria-busy className={`${card} space-y-1 p-3`}>
      {[0, 1, 2, 3, 4].map((row) => (
        <div
          key={row}
          className="h-14 animate-pulse rounded-[16px] bg-surface-2 motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${card} flex flex-col items-center gap-4 px-6 py-12 text-center text-muted-foreground`}
    >
      {children}
    </div>
  );
}

export function ActivityPage() {
  const page = useActivityPage();
  if (!page.address) return null;

  return (
    <section
      aria-labelledby="activity-title"
      className="mx-auto flex w-full max-w-[960px] flex-col gap-4"
    >
      <h2 id="activity-title" className="sr-only">
        {activityCopy.title}
      </h2>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex-1">
          <ActivityFilters
            type={page.filters.type}
            time={page.filters.time}
            search={page.filters.search}
            onType={page.setType}
            onTime={page.setTime}
            onSearch={page.setSearch}
          />
        </div>
        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <span className="flex items-center gap-1">
            {page.status === "ready" && page.total > 0 && (
              <span className="text-[15px] font-semibold text-muted-foreground tabular-nums sm:text-base">
                {activityCopy.count(page.matching)}
              </span>
            )}
            {page.status === "ready" && page.incomplete && (
              <InfoTip label={activityCopy.incompleteAbout}>{activityCopy.incomplete}</InfoTip>
            )}
          </span>
          <Button
            variant="outline"
            className="disabled:text-muted-foreground disabled:hover:bg-surface"
            onClick={page.statement.start}
            disabled={page.statement.disabled}
            aria-busy={page.statement.working || undefined}
            aria-describedby="statement-hint"
          >
            <ReceiveIcon />
            {activityCopy.statement.download}
          </Button>
          <span id="statement-hint" className="sr-only">
            {activityCopy.statement.hint}
          </span>
        </div>
      </div>

      {page.status === "loading" && <Skeleton />}

      {page.retry && (
        <div
          role="alert"
          className={`${card} flex items-center justify-between gap-3 px-5 py-5 text-[15px] text-muted-foreground sm:text-base`}
        >
          {sharedCopy.activity.failed}
          <Button size="chip" variant="outline" onClick={page.retry}>
            {sharedCopy.activity.retry}
          </Button>
        </div>
      )}

      {page.status === "ready" && page.total === 0 && (
        <Notice>
          <p>{sharedCopy.activity.empty}</p>
          <ButtonLink href="/faucet">{sharedCopy.getTokens}</ButtonLink>
        </Notice>
      )}

      {page.status === "ready" && page.total > 0 && page.lines.length === 0 && (
        <Notice>
          <p>{activityCopy.noneMatch}</p>
        </Notice>
      )}

      {page.status === "ready" && page.lines.length > 0 && (
        <>
          <ActivityTable lines={page.lines} now={page.now} onSelect={page.select} />
          <ActivityPages page={page.page} pages={page.pages} onPage={page.setPage} />
        </>
      )}

      <ActivityDetails
        line={page.selected}
        user={page.address}
        prices={page.prices}
        currency={page.currency}
        onClose={() => page.select(null)}
      />
    </section>
  );
}
