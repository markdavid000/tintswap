import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { JobList } from "../hooks/use-job-lists";
import { ordersCopy } from "../copy";

interface JobListViewProps<T> {
  title: string;
  empty: string;
  list: JobList<T>;
  children: (items: T[]) => ReactNode;
}

export function JobListView<T>({ title, empty, list, children }: JobListViewProps<T>) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-1 rounded-[24px] bg-surface p-2 shadow-card xl:max-h-[calc(100dvh-200px)] xl:overflow-y-auto"
    >
      <h2 className="px-3 pt-2 pb-1 text-lg font-semibold text-foreground">{title}</h2>
      <div>
        {list.status === "no-wallet" && (
          <p className="px-4 py-8 text-center text-muted-foreground">{ordersCopy.connectToSee}</p>
        )}
        {list.status === "loading" && (
          <div aria-busy className="space-y-2 p-1">
            {[0, 1].map((row) => (
              <div
                key={row}
                className="h-28 animate-pulse rounded-[20px] bg-surface-2 motion-reduce:animate-none"
              />
            ))}
          </div>
        )}
        {list.status === "failed" && (
          <div className="flex flex-col items-center gap-3 px-4 py-8 text-center text-muted-foreground">
            <p>{ordersCopy.listFailed}</p>
            <Button size="chip" variant="outline" onClick={list.retry}>
              {ordersCopy.retry}
            </Button>
          </div>
        )}
        {list.status === "ready" && list.items.length === 0 && (
          <p className="px-4 py-8 text-center text-muted-foreground">{empty}</p>
        )}
        {list.status === "ready" && list.items.length > 0 && (
          <ul className="flex flex-col gap-2">{children(list.items)}</ul>
        )}
      </div>
    </section>
  );
}
