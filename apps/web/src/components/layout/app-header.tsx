import Link from "next/link";
import { ChevronDownIcon } from "@/components/ui/icons";
import { BrandWordmark } from "./brand-mark";
import { layoutCopy } from "./copy";
import { WalletMenu } from "./wallet-menu";

const link =
  "rounded-full text-lg text-foreground outline-none focus-visible:ring-4 focus-visible:ring-accent/25";

function TradeMenu() {
  return (
    <div className="group/trade relative">
      <Link href="/swap" aria-haspopup="true" className={`${link} inline-flex items-center gap-1`}>
        {layoutCopy.trade}
        <ChevronDownIcon
          aria-hidden
          className="size-4 text-muted-foreground transition-transform duration-200 group-focus-within/trade:rotate-180 group-hover/trade:rotate-180"
        />
      </Link>
      <div className="invisible absolute top-full left-0 pt-2 opacity-0 transition-[opacity,visibility,translate] duration-200 ease-(--ease-out-soft) group-focus-within/trade:visible group-focus-within/trade:opacity-100 group-hover/trade:visible group-hover/trade:opacity-100">
        <ul
          aria-label={layoutCopy.tradeMenu.label}
          className="w-60 rounded-[20px] border border-border bg-surface p-2 shadow-float"
        >
          <li>
            <Link
              href="/swap"
              className="flex flex-col rounded-2xl px-3 py-2.5 outline-none hover:bg-surface-2 focus-visible:bg-surface-2"
            >
              <span className="font-semibold text-foreground">{layoutCopy.tradeMenu.swap}</span>
              <span className="text-sm text-muted-foreground">{layoutCopy.tradeMenu.swapHelp}</span>
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}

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
          <TradeMenu />
          <Link href="/shield" className={link}>
            {layoutCopy.shield}
          </Link>
          <Link href="/send" className={link}>
            {layoutCopy.send}
          </Link>
          <Link href="/faucet" className={link}>
            {layoutCopy.faucet}
          </Link>
        </nav>
      </div>
      <WalletMenu />
    </header>
  );
}
