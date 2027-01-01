"use client";

import { cn } from "cn";
import { Dialog as DialogPrimitive } from "radix-ui";
import Link from "next/link";
import { CloseIcon, MenuIcon } from "@/components/ui/icons";
import { BrandWordmark } from "./brand-mark";
import { layoutCopy } from "./copy";
import { isActive, SIDE_MENU, type NavLink } from "./nav-links";
import { useSideMenu } from "./use-side-menu";

const ROUND_BUTTON =
  "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25";

function MenuLink({
  link,
  pathname,
  onNavigate,
  nested,
}: {
  link: NavLink;
  pathname: string;
  onNavigate: () => void;
  nested?: boolean;
}) {
  const active = isActive(pathname, link.href);
  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center rounded-2xl px-3 text-foreground outline-none hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25",
        nested ? "min-h-11 text-base font-normal" : "min-h-12 text-[17px] font-semibold",
        active && "bg-surface-2 font-semibold"
      )}
    >
      {link.label}
    </Link>
  );
}

export function SideMenu() {
  const { open, setOpen, close, pathname } = useSideMenu();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        aria-label={layoutCopy.openMenu}
        className={cn(ROUND_BUTTON, "-ml-2 lg:hidden")}
      >
        <MenuIcon className="size-6" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 motion-overlay bg-black/40 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[min(320px,calc(100vw-48px))] motion-drawer flex-col rounded-r-[24px] border-r border-border bg-surface shadow-float outline-none"
        >
          <div className="flex h-[72px] shrink-0 items-center justify-between px-4">
            <DialogPrimitive.Title className="text-[24px] leading-none">
              <span className="sr-only">{layoutCopy.menuTitle}</span>
              <BrandWordmark {...layoutCopy.brand} />
            </DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label={layoutCopy.closeMenu} className={ROUND_BUTTON}>
              <CloseIcon className="size-6" />
            </DialogPrimitive.Close>
          </div>
          <nav aria-label={layoutCopy.nav} className="flex-1 overflow-y-auto px-3 pb-6">
            <ul className="flex flex-col gap-1">
              {SIDE_MENU.map((entry) =>
                "items" in entry ? (
                  <li key={entry.label} className="pt-3 first:pt-0">
                    <p className="px-3 pb-1 text-sm font-semibold text-muted-foreground">
                      {entry.label}
                    </p>
                    <ul aria-label={entry.listLabel} className="flex flex-col gap-0.5">
                      {entry.items.map((item) => (
                        <li key={item.href}>
                          <MenuLink link={item} pathname={pathname} onNavigate={close} nested />
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  <li key={entry.href} className="pt-1">
                    <MenuLink link={entry} pathname={pathname} onNavigate={close} />
                  </li>
                )
              )}
            </ul>
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
