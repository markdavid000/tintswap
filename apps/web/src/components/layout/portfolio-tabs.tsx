"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { layoutCopy, portfolioFrameCopy } from "./copy";

const TABS = [
  { href: "/portfolio/overview", label: layoutCopy.portfolioMenu.overview },
  { href: "/portfolio/tokens", label: layoutCopy.portfolioMenu.tokens },
  { href: "/portfolio/activity", label: layoutCopy.portfolioMenu.activity },
] as const;

function activeTab(pathname: string) {
  if (pathname === "/portfolio") return TABS[0].href;
  return TABS.find((tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`))?.href;
}

export function PortfolioTabs() {
  const active = activeTab(usePathname());
  return (
    <nav aria-label={portfolioFrameCopy.tabs} className="border-b border-border">
      <ul className="-mb-px flex gap-6">
        {TABS.map((tab) => {
          const current = tab.href === active;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center border-b-2 text-lg font-semibold transition-colors outline-none focus-visible:text-foreground",
                  current
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
