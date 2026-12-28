import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";
import { sharedCopy } from "./copy";

type TradeTab = "swap";

const TABS: readonly { tab: TradeTab; href: string; label: string }[] = [
  { tab: "swap", href: "/swap", label: sharedCopy.tabs.swap },
];

interface TradeCardProps {
  active: TradeTab;
  actions?: ReactNode;
  children: ReactNode;
}

export function TradeCard({ active, actions, children }: TradeCardProps) {
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-1">
      <div className="flex items-center justify-between pb-2">
        <nav aria-label={sharedCopy.tabs.label} className="flex gap-1">
          {TABS.map(({ tab, href, label }) => (
            <Link
              key={tab}
              href={href}
              aria-current={tab === active ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-2 text-base font-semibold transition-colors",
                tab === active
                  ? "bg-surface-2 text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        {actions}
      </div>
      {children}
    </div>
  );
}
