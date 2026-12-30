"use client";

import type { ReactNode } from "react";
import { ActivityRow } from "@/components/shared/activity-row";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { sharedCopy } from "@/components/shared/copy";
import { Segmented } from "@/components/shared/segmented";
import { Button, ButtonLink } from "@/components/ui/button";
import { ReceiveIcon } from "@/components/ui/icons";
import { activityCopy } from "../copy";
import { useActivityPage } from "../hooks/use-activity-page";
import { type ActivityFilter, dayLabel } from "../lib/group";

const FILTERS: readonly { value: ActivityFilter; label: string; icon: string }[] = (
  ["all", "swap", "send", "shield", "claim"] as const
).map((value) => ({
  value,
  label: activityCopy.filters[value],
  icon: activityCopy.filters[value],
}));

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
  const status = page.wallet.state.status;

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground">{activityCopy.title}</h1>
          <p className="text-muted-foreground">{activityCopy.intro}</p>
        </div>
        {status === "connected" && (
          <div className="flex items-center gap-3">
            {page.activity.status === "ready" && page.total > 0 && (
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                {activityCopy.count(page.total)}
              </span>
            )}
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
        )}
      </header>

      {status === "connected" && (
        <div className="overflow-x-auto">
          <Segmented
            label={activityCopy.filterLabel}
            value={page.filter}
            options={FILTERS}
            onChange={page.setFilter}
            className="min-w-[420px]"
          />
        </div>
      )}

      {(status === "disconnected" || status === "loading") && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{activityCopy.connectTitle}</p>
          <Button onClick={() => page.setConnectOpen(true)}>{activityCopy.connect}</Button>
        </Notice>
      )}

      {status === "wrong-network" && (
        <Notice>
          <Button onClick={page.wallet.switchNetwork}>{activityCopy.switchNetwork}</Button>
        </Notice>
      )}

      {status === "connected" && page.activity.status === "loading" && <Skeleton />}

      {status === "connected" && page.activity.status === "failed" && (
        <div
          role="alert"
          className={`${card} flex items-center justify-between gap-3 px-5 py-5 text-sm text-muted-foreground`}
        >
          {sharedCopy.activity.failed}
          <Button size="chip" variant="outline" onClick={page.activity.retry}>
            {sharedCopy.activity.retry}
          </Button>
        </div>
      )}

      {status === "connected" && page.activity.status === "ready" && page.total === 0 && (
        <Notice>
          <p>{sharedCopy.activity.empty}</p>
          <ButtonLink href="/faucet">{sharedCopy.getTokens}</ButtonLink>
        </Notice>
      )}

      {status === "connected" &&
        page.activity.status === "ready" &&
        page.total > 0 &&
        page.days.length === 0 && (
          <Notice>
            <p>{activityCopy.noneOfKind}</p>
          </Notice>
        )}

      {status === "connected" && page.activity.status === "ready" && page.days.length > 0 && (
        <div key={page.filter} className="flex motion-swap flex-col gap-5">
          {page.days.map((day) => {
            const label = dayLabel(day.time, page.now, activityCopy);
            return (
              <section key={day.key} aria-label={label} className="flex flex-col gap-2">
                <h2 className="px-2 text-sm font-semibold text-muted-foreground">{label}</h2>
                <ul className={card}>
                  {day.entries.map((entry) => (
                    <ActivityRow
                      key={`${entry.kind}:${entry.hash}`}
                      entry={entry}
                      now={day.time}
                      size="md"
                      time="clock"
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <ConnectWalletDialog
        open={page.connectOpen}
        onOpenChange={page.setConnectOpen}
        wallets={page.wallet.wallets}
        connecting={page.wallet.connecting}
        onConnect={page.wallet.connect}
      />
    </div>
  );
}
