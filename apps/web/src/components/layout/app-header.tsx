import Link from "next/link";
import { ChevronDownIcon } from "@/components/ui/icons";
import { BrandWordmark } from "./brand-mark";
import { layoutCopy } from "./copy";
import { WalletMenu } from "./wallet-menu";

const link =
  "rounded-full text-base text-foreground outline-none xl:text-lg focus-visible:ring-4 focus-visible:ring-accent/25";

interface NavMenuProps {
  href: string;
  label: string;
  listLabel: string;
  items: readonly { href: string; label: string }[];
}

function NavMenu({ href, label, listLabel, items }: NavMenuProps) {
  return (
    <div className="group/menu relative">
      <Link href={href} aria-haspopup="true" className={`${link} inline-flex items-center gap-1`}>
        {label}
        <ChevronDownIcon
          aria-hidden
          className="size-4 text-muted-foreground transition-transform duration-200 group-focus-within/menu:rotate-180 group-hover/menu:rotate-180"
        />
      </Link>
      <div className="invisible absolute top-full left-1/2 -translate-x-1/2 pt-2 opacity-0 transition-[opacity,visibility] duration-200 ease-(--ease-out-soft) group-focus-within/menu:visible group-focus-within/menu:opacity-100 group-hover/menu:visible group-hover/menu:opacity-100">
        <ul
          aria-label={listLabel}
          className="w-44 rounded-[20px] border border-border bg-surface p-2 shadow-float"
        >
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex rounded-2xl px-3 py-2.5 font-semibold text-foreground outline-none hover:bg-surface-2 focus-visible:bg-surface-2"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const TRADE_ITEMS = [
  { href: "/swap", label: layoutCopy.tradeMenu.swap },
  { href: "/limit", label: layoutCopy.tradeMenu.limit },
  { href: "/scheduled", label: layoutCopy.tradeMenu.scheduled },
] as const;
const PORTFOLIO_ITEMS = [
  { href: "/portfolio/overview", label: layoutCopy.portfolioMenu.overview },
  { href: "/portfolio/tokens", label: layoutCopy.portfolioMenu.tokens },
  { href: "/portfolio/activity", label: layoutCopy.portfolioMenu.activity },
] as const;
const PRIVACY_ITEMS = [
  { href: "/privacy", label: layoutCopy.privacyMenu.whatOthersSee },
  { href: "/sharing", label: layoutCopy.privacyMenu.sharing },
  { href: "/proofs", label: layoutCopy.privacyMenu.proofs },
] as const;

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
        <nav aria-label={layoutCopy.nav} className="hidden items-center gap-4 md:flex xl:gap-5">
          <NavMenu
            href="/swap"
            label={layoutCopy.trade}
            listLabel={layoutCopy.tradeMenu.label}
            items={TRADE_ITEMS}
          />
          <Link href="/shield" className={link}>
            {layoutCopy.shield}
          </Link>
          <Link href="/send" className={link}>
            {layoutCopy.send}
          </Link>
          <NavMenu
            href="/portfolio"
            label={layoutCopy.portfolio}
            listLabel={layoutCopy.portfolioMenu.label}
            items={PORTFOLIO_ITEMS}
          />
          <NavMenu
            href="/privacy"
            label={layoutCopy.privacy}
            listLabel={layoutCopy.privacyMenu.label}
            items={PRIVACY_ITEMS}
          />
          <Link href="/developers" className={`${link} max-lg:hidden`}>
            {layoutCopy.developers}
          </Link>
          <Link href="/faucet" className={`${link} max-lg:hidden`}>
            {layoutCopy.faucet}
          </Link>
        </nav>
      </div>
      <WalletMenu />
    </header>
  );
}
