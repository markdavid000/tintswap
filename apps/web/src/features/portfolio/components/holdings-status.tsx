import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { portfolioCopy } from "../copy";

export const card = "rounded-[24px] bg-surface shadow-card";

export const viewAll =
  "rounded-full text-[15px] font-semibold text-muted-foreground transition-colors sm:text-base outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25";

export function LoadingRows({ rows, className }: { rows: number; className?: string }) {
  return (
    <div aria-busy className={cn("space-y-1", className)}>
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={row}
          className="h-14 animate-pulse rounded-[16px] bg-surface-2 motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

interface LoadFailedProps {
  retry: () => void;
  message?: string;
  className?: string;
}

export function LoadFailed({ retry, message = portfolioCopy.failed, className }: LoadFailedProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-center justify-between gap-3 rounded-[18px] bg-surface-2 px-4 py-4 text-[15px] text-muted-foreground sm:text-base",
        className
      )}
    >
      {message}
      <Button size="chip" variant="outline" onClick={retry}>
        {portfolioCopy.retry}
      </Button>
    </div>
  );
}
