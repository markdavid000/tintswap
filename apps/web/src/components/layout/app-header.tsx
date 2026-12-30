import Link from "next/link";
import { BrandWordmark } from "./brand-mark";
import { layoutCopy } from "./copy";
import { WalletMenu } from "./wallet-menu";

export function AppHeader() {
  return (
    <header className="relative z-40 flex h-[72px] items-center justify-between gap-4 px-4 sm:px-6">
      <div className="flex items-center gap-6">
        <Link
          href="/"
          aria-label={layoutCopy.home}
          className="group flex items-center text-[26px] leading-none"
        >
          <BrandWordmark {...layoutCopy.brand} />
        </Link>
        <nav aria-label={layoutCopy.nav} className="hidden items-center gap-5 sm:flex">
          <Link href="/swap" className="text-lg text-foreground">
            {layoutCopy.trade}
          </Link>
          <Link href="/faucet" className="text-lg text-foreground">
            {layoutCopy.faucet}
          </Link>
        </nav>
      </div>
      <WalletMenu />
    </header>
  );
}
