"use client";

import { cn } from "cn";
import Image from "next/image";
import type { ReactNode } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  ArrowLeftIcon,
  CopyIcon,
  MoonIcon,
  PaletteIcon,
  PowerIcon,
  ReceiveIcon,
  SendIcon,
  SettingsIcon,
  SunIcon,
  SwitchIcon,
  TestTubeIcon,
} from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ThemeChoice } from "@/config/theme";
import { useTheme } from "@/hooks/use-theme";
import { layoutCopy } from "./copy";
import type { WalletView } from "./use-wallet-menu";

export function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

interface WalletPanelProps {
  address: string;
  activeWallet: { name: string; icon: string | null } | null;
  view: WalletView;
  onView: (view: WalletView) => void;
  onCopy: () => void;
  onSwitchWallet: () => void;
  onDisconnect: () => void;
}

const ROUND_BUTTON =
  "inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25";

function Avatar({
  activeWallet,
  size,
}: Pick<WalletPanelProps, "activeWallet"> & { size: "md" | "lg" }) {
  return (
    <span className="relative inline-flex">
      <span
        aria-hidden
        className={cn(
          "rounded-full bg-linear-to-br from-accent-bright via-accent to-lilac shadow-glass",
          size === "lg" ? "size-20" : "size-16"
        )}
      />
      {activeWallet?.icon && (
        <Image
          unoptimized
          src={activeWallet.icon}
          alt={activeWallet.name}
          width={22}
          height={22}
          className="absolute -right-1 -bottom-1 rounded-md bg-surface p-0.5 ring-2 ring-surface"
        />
      )}
    </span>
  );
}

function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="relative flex items-center justify-center pb-4">
      <button
        type="button"
        aria-label={layoutCopy.back}
        onClick={onBack}
        className={cn(ROUND_BUTTON, "absolute left-0")}
      >
        <ArrowLeftIcon />
      </button>
      <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
    </div>
  );
}

const THEMES: readonly { value: ThemeChoice; label: string; icon: ReactNode }[] = [
  { value: "auto", label: layoutCopy.themeAuto, icon: null },
  { value: "light", label: layoutCopy.themeLight, icon: <SunIcon className="size-[18px]" /> },
  { value: "dark", label: layoutCopy.themeDark, icon: <MoonIcon className="size-[18px]" /> },
];

function SettingsView({ onBack }: { onBack: () => void }) {
  const { theme, setTheme } = useTheme();
  return (
    <div className="p-5">
      <SubHeader title={layoutCopy.settings} onBack={onBack} />
      <DialogDescription className="sr-only">{layoutCopy.preferences}</DialogDescription>
      <p className="pb-2 text-sm font-semibold text-muted-foreground">{layoutCopy.preferences}</p>
      <div className="flex items-center justify-between gap-3 py-2">
        <span className="flex items-center gap-3 font-semibold">
          <PaletteIcon className="icon-tinted text-muted-foreground" />
          {layoutCopy.theme}
        </span>
        <div
          role="radiogroup"
          aria-label={layoutCopy.theme}
          className="flex rounded-full border border-border p-1"
        >
          {THEMES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={theme === option.value}
              aria-label={option.label}
              onClick={() => setTheme(option.value)}
              className={cn(
                "inline-flex h-8 min-w-10 cursor-pointer items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors",
                theme === option.value
                  ? "bg-surface-3 text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option.icon ?? option.label}
            </button>
          ))}
        </div>
      </div>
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
    <div className="flex flex-col items-center p-5">
      <div className="w-full">
        <SubHeader title={layoutCopy.receive} onBack={onBack} />
      </div>
      <Avatar activeWallet={activeWallet} size="lg" />
      <p className="mt-4 font-heading text-2xl font-semibold tracking-tight tabular-nums">
        {shortAddress(address)}
      </p>
      <DialogDescription className="mt-2 max-w-72 text-center text-sm text-muted-foreground">
        {layoutCopy.receiveHint}
      </DialogDescription>
      <button
        type="button"
        onClick={onCopy}
        className="mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-accent font-semibold text-accent-foreground transition-[background-color,scale] hover:bg-accent-hover active:scale-[0.98]"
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
  onView,
  onCopy,
  onSwitchWallet,
  onDisconnect,
}: WalletPanelProps) {
  return (
    <div className="p-5">
      <div className="flex items-start justify-between">
        <Avatar activeWallet={activeWallet} size="md" />
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={layoutCopy.settings}
            onClick={() => onView("settings")}
            className={cn(ROUND_BUTTON, "group/gear")}
          >
            <SettingsIcon className="icon-tinted size-6 transition-transform duration-500 ease-(--ease-out-soft) group-hover/gear:rotate-90" />
          </button>
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" aria-label={layoutCopy.walletOptions} className={ROUND_BUTTON}>
                <PowerIcon className="size-6" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="flex w-56 flex-col p-1.5">
              <button
                type="button"
                onClick={onSwitchWallet}
                className="flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 font-semibold transition-colors hover:bg-surface-2"
              >
                <SwitchIcon className="icon-tinted" />
                {layoutCopy.switchWallet}
              </button>
              <button
                type="button"
                onClick={onDisconnect}
                className="flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 font-semibold text-danger transition-colors hover:bg-danger-soft"
              >
                <PowerIcon />
                {layoutCopy.disconnect}
              </button>
            </PopoverContent>
          </Popover>
        </div>
      </div>
      <DialogTitle asChild>
        <button
          type="button"
          onClick={onCopy}
          title={layoutCopy.copyAddress}
          className="group/address mt-3 inline-flex cursor-pointer items-center gap-2 font-heading text-xl font-semibold tracking-tight tabular-nums"
        >
          {shortAddress(address)}
          <CopyIcon className="size-[18px] text-muted-foreground opacity-0 transition-opacity group-hover/address:opacity-100 group-focus-visible/address:opacity-100" />
        </button>
      </DialogTitle>
      <DialogDescription className="sr-only">{layoutCopy.account}</DialogDescription>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled
          className="relative flex h-28 cursor-default flex-col justify-between rounded-[20px] bg-accent-soft p-4 text-left text-accent opacity-60"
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
          className="flex h-28 cursor-pointer flex-col justify-between rounded-[20px] bg-accent-soft p-4 text-left text-accent transition-[background-color,scale] hover:bg-accent/15 active:scale-[0.98]"
        >
          <ReceiveIcon className="size-7" />
          <span className="text-lg font-semibold">{layoutCopy.receive}</span>
        </button>
      </div>
    </div>
  );
}

export function WalletPanel(props: WalletPanelProps) {
  return (
    <>
      <div className="flex items-center justify-center gap-2 border-b border-dashed border-success/30 bg-success-soft/50 px-4 py-3 text-center text-sm font-semibold text-success">
        <TestTubeIcon className="size-[18px] shrink-0" />
        {layoutCopy.testnet}
      </div>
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
    </>
  );
}
