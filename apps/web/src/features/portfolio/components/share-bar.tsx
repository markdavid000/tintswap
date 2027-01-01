import { cn } from "cn";
import { portfolioCopy } from "../copy";
import { formatShare } from "../lib/holdings";

const BPS = 10_000;

interface ShareBarProps {
  share: number;
  className?: string;
}

export function ShareBar({ share, className }: ShareBarProps) {
  const text = formatShare(share);
  return (
    <span
      title={portfolioCopy.shareOfTotal(text)}
      className={cn("inline-flex items-center justify-end gap-2 tabular-nums", className)}
    >
      <span
        role="meter"
        aria-label={portfolioCopy.shareOfTotal(text)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={share / 100}
        className="relative h-1.5 w-12 overflow-hidden rounded-full bg-border"
      >
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-foreground"
          style={{ width: `${(share / BPS) * 100}%` }}
        />
      </span>
      <span aria-hidden>{text}</span>
    </span>
  );
}
