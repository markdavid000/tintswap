"use client";

import { cn } from "cn";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowLeftIcon,
  CopyIcon,
  CurrencyIcon,
  DangerCircleIcon,
  MoonIcon,
  PaletteIcon,
  PowerIcon,
  ReceiveIcon,
  SendIcon,
  SettingsIcon,
  SunIcon,
  SwitchIcon,
  WrenchIcon,
  EyeClosedIcon,
  EyeIcon,
} from "@/components/ui/icons";
import { getAddress } from "viem";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { useRecentActivity } from "@/hooks/use-recent-activity";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/shared/segmented";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { LocalCurrency } from "@/config/currency";
import type { ThemeChoice } from "@/config/theme";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { useRevealPermit } from "@/hooks/use-reveal-permit";
import { useTheme } from "@/hooks/use-theme";
import { ActivityRow } from "@/components/shared/activity-row";
import { InfoTip } from "@/components/shared/info-tip";
import { sharedCopy } from "@/components/shared/copy";
import { shortAddress } from "@/lib/address";
import { layoutCopy } from "./copy";
import type { WalletView } from "./use-wallet-menu";

interface PowerMenu {
  open: boolean;
  setOpen: (open: boolean) => void;
  hold: () => void;
  release: () => void;
}

interface GuestAccount {
  forgetting: boolean;
  onForget: () => void;
}

interface WalletPanelProps {
  address: string;
  activeWallet: { name: string; icon: string | null } | null;
  guest: GuestAccount | null;
  view: WalletView;
  onView: (view: WalletView) => void;
  power: PowerMenu;
  onCopy: () => void;
  onSwitchWallet: () => void;
  onDisconnect: () => void;
  onNavigate: () => void;
}

const TILE =
  "flex h-[104px] cursor-pointer flex-col justify-between rounded-[20px] bg-accent-soft p-4 text-left text-accent transition-[background-color,scale] outline-none hover:bg-accent/15 focus-visible:ring-4 focus-visible:ring-accent/25 active:scale-[0.98]";

const ROUND_BUTTON =
  "inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25 data-[state=open]:bg-surface-2";

function Avatar({
  address,
  activeWallet,
  size,
}: Pick<WalletPanelProps, "address" | "activeWallet"> & { size: "md" | "lg" }) {
  return (
    <span className="relative inline-flex">
      <AddressAvatar address={address} className={size === "lg" ? "size-20" : "size-[60px]"} />
      {activeWallet?.icon && (
        <Image
          unoptimized
          src={activeWallet.icon}
          alt={activeWallet.name}
          width={20}
          height={20}
          className="absolute -right-1 -bottom-0.5 rounded-md bg-surface p-0.5 ring-2 ring-surface"
        />
      )}
    </span>
  );
}

function SubHeader({
  title,
  onBack,
  info,
}: {
  title: string;
  onBack: () => void;
  info?: ReactNode;
}) {
  return (
    <div className="relative flex h-11 items-center justify-center">
      <button
        type="button"
        aria-label={layoutCopy.back}
        onClick={onBack}
        className={cn(ROUND_BUTTON, "absolute -left-2")}
      >
        <ArrowLeftIcon className="size-6" />
      </button>
      <h2 className="text-lg font-semibold">{title}</h2>
      {info && <div className="absolute -right-1">{info}</div>}
    </div>
  );
}

const THEMES: readonly { value: ThemeChoice; label: string; icon?: ReactNode }[] = [
  { value: "auto", label: layoutCopy.themeAuto, icon: layoutCopy.themeAuto },
  { value: "light", label: layoutCopy.themeLight, icon: <SunIcon className="size-[18px]" /> },
  { value: "dark", label: layoutCopy.themeDark, icon: <MoonIcon className="size-[18px]" /> },
];

const CURRENCIES: readonly { value: LocalCurrency; label: string }[] = [
  { value: "USD", label: layoutCopy.currencyNames.USD },
  { value: "EUR", label: layoutCopy.currencyNames.EUR },
];

function SettingRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3">
      <span className="flex items-center gap-3 text-base font-semibold">
        {icon}
        {label}
      </span>
      {children}
    </div>
  );
}

function BalancesSetting() {
  const permit = useRevealPermit();
  if (permit.status !== "granted" && permit.status !== "needed") return null;
  const granted = permit.status === "granted";
  return (
    <SettingRow
      icon={
        granted ? (
          <EyeIcon className="icon-tinted text-muted-foreground" />
        ) : (
          <EyeClosedIcon className="icon-tinted text-muted-foreground" />
        )
      }
      label={layoutCopy.balances}
    >
      <Button
        variant="soft"
        size="chip"
        disabled={permit.granting}
        onClick={granted ? permit.hide : permit.grant}
      >
        {granted ? layoutCopy.hideBalances : layoutCopy.revealBalances}
      </Button>
    </SettingRow>
  );
}

function SettingsView({ onBack }: { onBack: () => void }) {
  const { theme, setTheme } = useTheme();
  const { currency, setCurrency } = useLocalCurrency();
  return (
    <div className="animate-view-forward px-4 pt-3 pb-4">
      <SubHeader title={layoutCopy.settings} onBack={onBack} />
      <p className="pt-4 pb-1 text-sm font-semibold text-muted-foreground">
        {layoutCopy.preferences}
      </p>
      <SettingRow
        icon={<PaletteIcon className="icon-tinted text-muted-foreground" />}
        label={layoutCopy.theme}
      >
        <Segmented label={layoutCopy.theme} value={theme} options={THEMES} onChange={setTheme} />
      </SettingRow>
      <SettingRow
        icon={<CurrencyIcon className="icon-tinted text-muted-foreground" />}
        label={layoutCopy.localCurrency}
      >
        <Segmented
          label={layoutCopy.localCurrency}
          value={currency}
          options={CURRENCIES}
          onChange={setCurrency}
        />
      </SettingRow>
      <BalancesSetting />
    </div>
  );
}

function ReceiveView({
  address,
  activeWallet,
  onBack,
  onCopy,
}: Pick<WalletPanelProps, "address" | "activeWallet" | "onCopy"> & { onBack: () => void }) {
  return (
    <div className="flex animate-view-forward flex-col items-center px-4 pt-3 pb-5">
      <div className="w-full">
        <SubHeader
          title={layoutCopy.receive}
          onBack={onBack}
          info={<InfoTip label={layoutCopy.receiveAbout}>{layoutCopy.receiveHint}</InfoTip>}
        />
      </div>
      <div className="mt-4">
        <Avatar address={address} activeWallet={activeWallet} size="lg" />
      </div>
      <p className="mt-4 font-heading text-2xl font-semibold tracking-tight tabular-nums">
        {shortAddress(address)}
      </p>
      <button
        type="button"
        onClick={onCopy}
        className="mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-accent font-semibold text-accent-foreground transition-[background-color,scale] hover:bg-accent-hover active:scale-[0.98]"
      >
        <CopyIcon />
        {layoutCopy.copyAddress}
      </button>
    </div>
  );
}

function ForgetView({ guest, onBack }: { guest: GuestAccount; onBack: () => void }) {
  return (
    <div className="flex animate-view-forward flex-col items-center px-4 pt-3 pb-5">
      <div className="w-full">
        <SubHeader title={layoutCopy.forgetGuest} onBack={onBack} />
      </div>
      <span className="mt-4 inline-flex size-14 items-center justify-center rounded-full bg-danger-soft text-danger">
        <DangerCircleIcon className="size-7" />
      </span>
      <p className="mt-4 max-w-72 text-center text-[15px] text-muted-foreground md:text-base">
        {layoutCopy.forgetWarning}
      </p>
      <button
        type="button"
        disabled={guest.forgetting}
        onClick={guest.onForget}
        className="mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-soft font-semibold text-danger transition-[background-color,scale] outline-none hover:bg-danger/20 focus-visible:ring-4 focus-visible:ring-danger/25 active:scale-[0.98] disabled:cursor-default disabled:opacity-60"
      >
        {layoutCopy.forgetConfirm}
      </button>
      <Button variant="ghost" className="mt-2 w-full" onClick={onBack}>
        {layoutCopy.keepGuest}
      </Button>
    </div>
  );
}

function HomeView({
  address,
  activeWallet,
  guest,
  view,
  onView,
  power,
  onCopy,
  onSwitchWallet,
  onDisconnect,
  onNavigate,
}: WalletPanelProps) {
  return (
    <div className={cn("px-4 pt-4 pb-4", view === "home" && "animate-view-back")}>
      <div className="flex items-start justify-between">
        <Avatar address={address} activeWallet={activeWallet} size="md" />
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={layoutCopy.settings}
            onClick={() => onView("settings")}
            className={cn(ROUND_BUTTON, "group/gear")}
          >
            <SettingsIcon className="icon-tinted size-6 transition-transform duration-500 ease-(--ease-out-soft) group-hover/gear:rotate-90" />
          </button>
          <Popover open={power.open} onOpenChange={power.setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={layoutCopy.walletOptions}
                onPointerEnter={power.hold}
                onPointerLeave={power.release}
                className={ROUND_BUTTON}
              >
                <PowerIcon className="size-6" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              sideOffset={4}
              onPointerEnter={power.hold}
              onPointerLeave={power.release}
              className="flex w-60 flex-col p-2"
            >
              <button
                type="button"
                onClick={onSwitchWallet}
                className="flex h-12 cursor-pointer items-center gap-3 rounded-xl px-3 font-semibold transition-colors hover:bg-surface-2"
              >
                <SwitchIcon className="icon-tinted" />
                {layoutCopy.switchWallet}
              </button>
              <button
                type="button"
                onClick={onDisconnect}
                className="flex h-12 cursor-pointer items-center gap-3 rounded-xl px-3 font-semibold transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <PowerIcon />
                {layoutCopy.disconnect}
              </button>
              {guest && (
                <button
                  type="button"
                  onClick={() => {
                    power.setOpen(false);
                    onView("forget");
                  }}
                  className="flex h-12 cursor-pointer items-center gap-3 rounded-xl px-3 font-semibold transition-colors hover:bg-danger-soft hover:text-danger"
                >
                  <DangerCircleIcon />
                  {layoutCopy.forgetGuest}
                </button>
              )}
            </PopoverContent>
          </Popover>
        </div>
      </div>
      <button
        type="button"
        onClick={onCopy}
        aria-label={layoutCopy.copyAddress}
        className="group/address mt-2 inline-flex cursor-pointer items-center gap-2 text-lg font-semibold tabular-nums"
      >
        {shortAddress(address)}
        <CopyIcon className="size-[18px] text-muted-foreground opacity-0 transition-opacity group-hover/address:opacity-100 group-focus-visible/address:opacity-100" />
      </button>
      {guest && (
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-sm font-semibold text-success">
          <WrenchIcon className="size-3.5" />
          {layoutCopy.guestLabel}
        </p>
      )}
      <div className="mt-5 grid grid-cols-3 gap-2.5">
        <Link href="/send" onClick={onNavigate} className={TILE}>
          <SendIcon className="size-7" />
          <span className="text-lg font-semibold">{layoutCopy.send}</span>
        </Link>
        <button type="button" onClick={() => onView("receive")} className={TILE}>
          <ReceiveIcon className="size-7" />
          <span className="text-lg font-semibold">{layoutCopy.receive}</span>
        </button>
        <Link href="/shield" onClick={onNavigate} className={TILE}>
          <EyeClosedIcon className="size-7" />
          <span className="text-lg font-semibold">{layoutCopy.shield}</span>
        </Link>
      </div>
      <ActivitySection address={address} onNavigate={onNavigate} />
    </div>
  );
}

const PANEL_ROWS = 5;

function ActivitySection({ address, onNavigate }: { address: string; onNavigate: () => void }) {
  const activity = useRecentActivity(getAddress(address));
  return (
    <section aria-label={layoutCopy.recentActivity} className="mt-6">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-base font-semibold">{layoutCopy.recentActivity}</h3>
        <Link
          href="/portfolio/activity"
          onClick={onNavigate}
          className="rounded-full text-[15px] font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25"
        >
          {layoutCopy.seeAll}
        </Link>
      </div>
      {activity.status === "loading" && (
        <div aria-busy className="mt-2 space-y-2">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-[16px] bg-surface-2 motion-reduce:animate-none"
            />
          ))}
        </div>
      )}
      {activity.status === "failed" && (
        <div
          role="alert"
          className="mt-2 flex items-center justify-between gap-3 rounded-[18px] bg-surface-2 px-4 py-4 text-[15px] text-muted-foreground"
        >
          {sharedCopy.activity.failed}
          <Button size="chip" variant="outline" onClick={activity.retry}>
            {sharedCopy.activity.retry}
          </Button>
        </div>
      )}
      {activity.status === "ready" && activity.entries.length === 0 && (
        <p className="mt-2 rounded-[18px] bg-surface-2 px-4 py-5 text-center text-[15px] text-muted-foreground">
          {sharedCopy.activity.empty}
        </p>
      )}
      {activity.status === "ready" && activity.entries.length > 0 && (
        <ul className="mt-1">
          {activity.entries.slice(0, PANEL_ROWS).map((entry) => (
            <ActivityRow
              key={`${entry.kind}:${entry.hash}`}
              entry={entry}
              now={activity.checkedAt}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export function WalletPanel(props: WalletPanelProps) {
  return (
    <div aria-label={layoutCopy.account} role="region" className="overflow-hidden">
      {props.view === "home" && (
        <div className="flex items-center justify-center gap-2 border-b border-dashed border-success/30 bg-success-soft/50 px-4 py-3 text-[15px] font-semibold text-success">
          <WrenchIcon className="size-[18px] shrink-0" />
          {layoutCopy.testnet}
        </div>
      )}
      {props.view === "settings" && <SettingsView onBack={() => props.onView("home")} />}
      {props.view === "receive" && (
        <ReceiveView
          address={props.address}
          activeWallet={props.activeWallet}
          onCopy={props.onCopy}
          onBack={() => props.onView("home")}
        />
      )}
      {props.view === "forget" && props.guest && (
        <ForgetView guest={props.guest} onBack={() => props.onView("home")} />
      )}
      {props.view === "home" && <HomeView {...props} />}
    </div>
  );
}
