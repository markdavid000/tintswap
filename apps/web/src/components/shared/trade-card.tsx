import { cn } from "cn";
import type { ReactNode } from "react";

interface TradeCardProps {
  title: string;
  heading?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function TradeCard({
  title,
  heading,
  actions,
  className,
  bodyClassName,
  children,
}: TradeCardProps) {
  return (
    <section
      aria-label={title}
      className={cn("mx-auto flex w-full max-w-[480px] flex-col gap-1", className)}
    >
      <div className="flex items-center justify-between pb-2">
        {heading ?? (
          <span className="rounded-full bg-surface-2 px-4 py-2 text-base font-semibold text-foreground select-none">
            {title}
          </span>
        )}
        {actions}
      </div>
      <div
        className={cn(
          "flex flex-col gap-1 rounded-[24px] bg-surface p-2 shadow-card",
          bodyClassName
        )}
      >
        {children}
      </div>
    </section>
  );
}
