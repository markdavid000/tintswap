import { cn } from "cn";
import Link from "next/link";
import { sharedCopy } from "./copy";

export type TradeTab = "swap" | "limit" | "scheduled";

const TABS: readonly { value: TradeTab; href: string }[] = [
  { value: "swap", href: "/swap" },
  { value: "limit", href: "/limit" },
  { value: "scheduled", href: "/scheduled" },
];

export function TradeTabs({ active }: { active: TradeTab }) {
  return (
    <nav aria-label={sharedCopy.tradeTabs.label}>
      <ul className="flex items-center gap-1">
        {TABS.map((tab) => (
          <li key={tab.value}>
            <Link
              href={tab.href}
              aria-current={tab.value === active ? "page" : undefined}
              className={cn(
                "inline-flex rounded-full px-4 py-2 text-base font-semibold transition-colors outline-none select-none focus-visible:ring-4 focus-visible:ring-accent/25",
                tab.value === active
                  ? "bg-surface-2 text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {sharedCopy.tradeTabs[tab.value]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
