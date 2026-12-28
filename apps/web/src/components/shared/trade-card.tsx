import { cn } from "cn";
import type { ReactNode } from "react";

interface TradeCardProps {
  title: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function TradeCard({ title, actions, className, children }: TradeCardProps) {
  return (
    <section
      aria-label={title}
      className={cn("mx-auto flex w-full max-w-[480px] flex-col gap-1", className)}
    >
      <div className="flex items-center justify-between pb-2">
        <span className="rounded-full bg-surface-2 px-4 py-2 text-base font-semibold text-foreground select-none">
          {title}
        </span>
        {actions}
      </div>
      {children}
    </section>
  );
}
