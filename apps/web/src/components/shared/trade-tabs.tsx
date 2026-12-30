import { cn } from "cn";
import Link from "next/link";
import { sharedCopy } from "./copy";

const TABS = [
  { key: "swap", href: "/swap", label: sharedCopy.tradeTabs.swap },
  { key: "shield", href: "/shield", label: sharedCopy.tradeTabs.shield },
] as const;

export type TradeTab = (typeof TABS)[number]["key"];

export function TradeTabs({ active }: { active: TradeTab }) {
  return (
    <nav aria-label={sharedCopy.tradeTabs.label} className="flex items-center gap-1">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "rounded-full px-4 py-2 text-base font-semibold transition-colors duration-200 select-none focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none",
            tab.key === active
              ? "bg-surface-2 text-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
