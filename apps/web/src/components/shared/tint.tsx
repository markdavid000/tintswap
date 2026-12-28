import { cn } from "cn";
import type { ReactNode } from "react";
import { sharedCopy } from "./copy";

interface TintProps {
  sealed: boolean;
  children: ReactNode;
  className?: string;
}

export function Tint({ sealed, children, className }: TintProps) {
  return (
    <span className={cn("relative inline-flex items-center", className)}>
      <span
        aria-hidden={sealed}
        className={cn(
          "transition-[opacity,filter] duration-300 motion-reduce:transition-none",
          sealed && "opacity-0 blur-sm select-none"
        )}
      >
        {children}
      </span>
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-[-6px] inset-y-[-2px] origin-top overflow-hidden rounded-full bg-tint-soft backdrop-blur-md",
          "transition-[clip-path,opacity] duration-500 ease-out motion-reduce:transition-opacity",
          sealed
            ? "opacity-100 [clip-path:inset(0_0_0_0)]"
            : "opacity-0 [clip-path:inset(0_0_100%_0)] motion-reduce:[clip-path:inset(0_0_0_0)]"
        )}
      >
        <span className="absolute inset-y-0 left-0 w-1/3 animate-tint-sweep bg-gradient-to-r from-transparent via-white/40 to-transparent motion-reduce:hidden dark:via-white/10" />
      </span>
      {sealed && <span className="sr-only">{sharedCopy.hiddenAmount}</span>}
    </span>
  );
}
