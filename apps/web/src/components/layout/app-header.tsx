import Link from "next/link";
import { BrandSymbol, BrandWordmark } from "./brand-mark";
import { layoutCopy } from "./copy";
import { WalletMenu } from "./wallet-menu";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 flex h-[72px] items-center justify-between gap-4 bg-background/80 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-6">
        <Link
          href="/"
          aria-label={layoutCopy.home}
          className="group flex items-center gap-1.5 text-[23px] leading-none"
        >
          <BrandSymbol className="h-[1.05em] w-auto transition-transform duration-500 ease-(--ease-out-soft) group-hover:scale-105" />
          <BrandWordmark {...layoutCopy.brand} />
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
