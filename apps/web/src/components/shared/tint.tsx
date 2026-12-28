import { cn } from "cn";
import type { ReactNode } from "react";
import { sharedCopy } from "./copy";

interface TintProps {
  sealed: boolean;
  children: ReactNode;
  className?: string;
}

export function Tint({ sealed, children, className }: TintProps) {
  if (sealed) {
    return (
      <span className={cn("relative inline-flex items-center", className)}>
        <span
          aria-hidden
          className="animate-blur-breathe pr-[0.3em] tabular-nums opacity-75 blur-[max(0.24em,5px)] select-none"
        >
          {sharedCopy.hiddenPlaceholder}
        </span>
        <span className="sr-only">{sharedCopy.hiddenAmount}</span>
      </span>
    );
  }
  return (
    <span className={cn("relative inline-flex animate-fade-in-soft items-center", className)}>
      {children}
    </span>
  );
}
