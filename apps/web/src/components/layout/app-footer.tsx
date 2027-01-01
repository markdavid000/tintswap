import Link from "next/link";
import { ArrowRightUpIcon } from "@/components/ui/icons";
import { siteConfig } from "@/config/site";
import { footerCopy } from "./copy";

const link =
  "inline-flex items-center gap-1 rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25";

export function AppFooter() {
  return (
    <footer className="shrink-0 border-t border-border px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <span className="font-heading text-lg font-bold tracking-[-0.03em] text-foreground">
            {siteConfig.name}
          </span>
          <p className="text-[15px] text-faint-foreground">{footerCopy.testnet}</p>
        </div>
        <nav aria-label={footerCopy.label}>
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <li>
              <Link href="/start" className={link}>
                {footerCopy.start}
              </Link>
            </li>
            <li>
              <Link href="/how-it-works" className={link}>
                {footerCopy.howItWorks}
              </Link>
            </li>
            <li>
              <Link href="/developers" className={link}>
                {footerCopy.developers}
              </Link>
            </li>
            <li>
              <a
                href={siteConfig.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={link}
              >
                {footerCopy.github}
                <ArrowRightUpIcon className="size-4" />
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
