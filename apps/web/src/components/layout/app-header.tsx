import { cn } from "cn";
import Link from "next/link";
import { ChevronDownIcon } from "@/components/ui/icons";
import { BrandWordmark } from "./brand-mark";
import { layoutCopy } from "./copy";
import {
  DEVELOPERS,
  FAUCET,
  PORTFOLIO,
  PRIVACY,
  SEND,
  SHIELD,
  TRADE,
  type NavGroup,
  type NavLink,
} from "./nav-links";
import { SideMenu } from "./side-menu";
import { WalletMenu } from "./wallet-menu";

const link =
  "cursor-pointer rounded-full text-base whitespace-nowrap text-foreground outline-none xl:text-lg focus-visible:ring-4 focus-visible:ring-accent/25";

const MORE: Omit<NavGroup, "href"> = {
  label: layoutCopy.more,
  listLabel: layoutCopy.moreMenu,
  items: [DEVELOPERS, FAUCET],
};

function NavMenu({
  group,
  className,
}: {
  group: Omit<NavGroup, "href"> & { href?: string };
  className?: string;
}) {
  const trigger = (
    <>
      {group.label}
      <ChevronDownIcon
        aria-hidden
        className="size-4 text-muted-foreground transition-transform duration-200 group-focus-within/menu:rotate-180 group-hover/menu:rotate-180"
      />
    </>
  );
  return (
    <div className={cn("group/menu relative", className)}>
      {group.href ? (
        <Link
          href={group.href}
          aria-haspopup="true"
          className={`${link} inline-flex items-center gap-1`}
        >
          {trigger}
        </Link>
      ) : (
        <button
          type="button"
          aria-haspopup="true"
          className={`${link} inline-flex items-center gap-1`}
        >
          {trigger}
        </button>
      )}
      <div className="invisible absolute top-full left-1/2 -translate-x-1/2 pt-2 opacity-0 transition-[opacity,visibility] duration-200 ease-(--ease-out-soft) group-focus-within/menu:visible group-focus-within/menu:opacity-100 group-hover/menu:visible group-hover/menu:opacity-100">
        <ul
          aria-label={group.listLabel}
          className="w-48 rounded-[20px] border border-border bg-surface p-2 shadow-float"
        >
          {group.items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex rounded-2xl px-3 py-2.5 text-base font-semibold text-foreground outline-none hover:bg-surface-2 focus-visible:bg-surface-2"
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

function TopLink({ item, className }: { item: NavLink; className?: string }) {
  return (
    <Link href={item.href} className={cn(link, className)}>
      {item.label}
    </Link>
  );
}

export function AppHeader() {
  return (
    <header className="relative z-40 flex h-[72px] shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 lg:gap-6">
        <SideMenu />
        <Link
          href="/"
          aria-label={layoutCopy.home}
          className="group flex items-center text-[22px] leading-none sm:text-[26px]"
        >
          <BrandWordmark {...layoutCopy.brand} />
        </Link>
        <nav aria-label={layoutCopy.nav} className="hidden items-center gap-4 lg:flex xl:gap-5">
          <NavMenu group={TRADE} />
          <TopLink item={SHIELD} />
          <TopLink item={SEND} />
          <NavMenu group={PORTFOLIO} />
          <NavMenu group={PRIVACY} />
          <TopLink item={DEVELOPERS} className="max-xl:hidden" />
          <TopLink item={FAUCET} className="max-xl:hidden" />
          <NavMenu group={MORE} className="xl:hidden" />
        </nav>
      </div>
      <WalletMenu />
    </header>
  );
}
