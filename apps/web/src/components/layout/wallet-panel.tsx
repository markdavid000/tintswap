"use client";

import { cn } from "cn";
import Image from "next/image";
import type { ReactNode } from "react";
import {
  ArrowLeftIcon,
  CopyIcon,
  CurrencyIcon,
  MoonIcon,
  PaletteIcon,
  PowerIcon,
  ReceiveIcon,
  SendIcon,
  SettingsIcon,
  SunIcon,
  SwitchIcon,
  WrenchIcon,
} from "@/components/ui/icons";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { LocalCurrency } from "@/config/currency";
import type { ThemeChoice } from "@/config/theme";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { useTheme } from "@/hooks/use-theme";
import { layoutCopy } from "./copy";
import type { WalletView } from "./use-wallet-menu";

export function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

interface PowerMenu {
  open: boolean;
  setOpen: (open: boolean) => void;
  hold: () => void;
  release: () => void;
}

interface WalletPanelProps {
  address: string;
  activeWallet: { name: string; icon: string | null } | null;
  view: WalletView;
  onView: (view: WalletView) => void;
  power: PowerMenu;
  onCopy: () => void;
  onSwitchWallet: () => void;
  onDisconnect: () => void;
}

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

function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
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
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-full border border-border p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          onClick={() => onChange(option.value)}
          className={cn(
            "inline-flex h-8 min-w-11 cursor-pointer items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors",
            value === option.value
              ? "bg-surface-3 text-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {option.icon ?? option.value}
        </button>
      ))}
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
        <SubHeader title={layoutCopy.receive} onBack={onBack} />
      </div>
      <div className="mt-4">
        <Avatar address={address} activeWallet={activeWallet} size="lg" />
      </div>
      <p className="mt-4 font-heading text-2xl font-semibold tracking-tight tabular-nums">
        {shortAddress(address)}
      </p>
      <p className="mt-2 max-w-72 text-center text-sm text-muted-foreground">
        {layoutCopy.receiveHint}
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

function HomeView({
  address,
  activeWallet,
  view,
  onView,
  power,
  onCopy,
  onSwitchWallet,
  onDisconnect,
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
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled
          className="relative flex h-[104px] cursor-default flex-col justify-between rounded-[20px] bg-accent-soft p-4 text-left text-accent opacity-60"
        >
          <SendIcon className="size-7" />
          <span className="text-lg font-semibold">{layoutCopy.send}</span>
          <span className="absolute top-3 right-3 rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            {layoutCopy.soon}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onView("receive")}
          className="flex h-[104px] cursor-pointer flex-col justify-between rounded-[20px] bg-accent-soft p-4 text-left text-accent transition-[background-color,scale] hover:bg-accent/15 active:scale-[0.98]"
        >
          <ReceiveIcon className="size-7" />
          <span className="text-lg font-semibold">{layoutCopy.receive}</span>
        </button>
      </div>
      <section aria-label={layoutCopy.recentActivity} className="mt-6">
        <h3 className="px-1 text-base font-semibold">{layoutCopy.recentActivity}</h3>
        <p className="mt-2 rounded-[18px] bg-surface-2 px-4 py-5 text-center text-sm text-muted-foreground">
          {layoutCopy.noActivity}
        </p>
      </section>
    </div>
  );
}

export function WalletPanel(props: WalletPanelProps) {
  return (
    <div aria-label={layoutCopy.account} role="region" className="overflow-hidden">
      {props.view === "home" && (
        <div className="flex items-center justify-center gap-2 border-b border-dashed border-success/30 bg-success-soft/50 px-4 py-3 text-sm font-semibold text-success">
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
      {props.view === "home" && <HomeView {...props} />}
    </div>
  );
}
