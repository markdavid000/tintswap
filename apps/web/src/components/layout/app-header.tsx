import Link from "next/link";
import { siteConfig } from "@/config/site";
import { BrandMark } from "./brand-mark";
import { layoutCopy } from "./copy";
import { WalletMenu } from "./wallet-menu";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 flex h-[72px] items-center justify-between gap-4 bg-background/80 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-6">
        <Link href="/" aria-label={layoutCopy.home} className="flex items-center gap-2">
          <BrandMark />
          <span className="font-heading text-xl font-semibold tracking-tight">
            {siteConfig.name}
          </span>
        </Link>
        <nav aria-label={layoutCopy.nav} className="hidden items-center gap-5 sm:flex">
          <Link href="/swap" className="text-lg text-foreground">
            {layoutCopy.trade}
          </Link>
        </nav>
      </div>
      <WalletMenu />
    </header>
  );
}
