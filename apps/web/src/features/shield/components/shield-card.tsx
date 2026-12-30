"use client";

import { cn } from "cn";
import { useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { TradeTabs } from "@/components/shared/trade-tabs";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  ArrowDownIcon,
  ChevronDownIcon,
  EyeClosedIcon,
  EyeIcon,
  InfoCircleIcon,
} from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import { NATIVE_KEY, visibleSymbol } from "@/hooks/use-public-balance";
import { formatAmount } from "@/lib/amount";
import { type ShieldBalance, type ShieldButton, useShieldCard } from "../hooks/use-shield-card";
import type { ShieldMode } from "../hooks/use-shield";
import { shieldCopy } from "../copy";

const SHARES = [25, 50, 75, 100] as const;

const reveal =
  "translate-y-1 opacity-0 transition-[opacity,translate,scale] duration-300 ease-(--ease-out-soft) group-focus-within/panel:translate-y-0 group-focus-within/panel:opacity-100 group-hover/panel:translate-y-0 group-hover/panel:opacity-100";

function shownSymbol(mode: ShieldMode, token: AppToken) {
  return mode === "shield" ? visibleSymbol(token) : token.symbol;
}

function buttonText(button: ShieldButton, mode: ShieldMode) {
  switch (button.kind) {
    case "select-token":
      return shieldCopy.button.selectToken;
    case "get-tokens":
      return shieldCopy.button.getTokens(shownSymbol(mode, button.token));
    case "nothing-hidden":
      return shieldCopy.button.nothingHidden(button.token.symbol);
    case "enter-amount":
      return shieldCopy.button.enterAmount;
    case "connect":
      return shieldCopy.button.connect;
    case "switch":
      return shieldCopy.button.switchNetwork;
    case "reveal":
      return button.revealing ? shieldCopy.button.revealing : shieldCopy.button.reveal;
    case "checking-balance":
      return shieldCopy.button.checkingBalance;
    case "balance-failed":
      return shieldCopy.button.balanceFailed;
    case "not-enough":
      return shieldCopy.button.notEnough(shownSymbol(mode, button.token));
    case "keep-fee":
      return shieldCopy.button.keepFee;
    case "go":
      return button.mode === "shield"
        ? shieldCopy.button.shield(visibleSymbol(button.token))
        : shieldCopy.button.unshield(button.token.symbol);
  }
}

const ACTIVE: ReadonlySet<ShieldButton["kind"]> = new Set([
  "connect",
  "switch",
  "reveal",
  "balance-failed",
  "go",
]);

function BalanceLine({
  mode,
  token,
  balance,
}: {
  mode: ShieldMode;
  token: AppToken;
  balance: ShieldBalance;
}) {
  if (balance.status === "none") return null;
  if (balance.status === "loading") {
    return (
      <span
        aria-label={shieldCopy.balanceLabel[mode]}
        className="h-4 w-20 animate-pulse rounded-full bg-surface-3"
      />
    );
  }
  if (balance.status === "failed") {
    return (
      <button
        type="button"
        onClick={balance.retry}
        className="cursor-pointer font-semibold text-foreground hover:underline"
      >
        {shieldCopy.balanceFailed}
      </button>
    );
  }
  if (balance.status === "sealed") {
    return (
      <button
        type="button"
        onClick={balance.reveal}
        disabled={balance.revealing}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface-3 px-2.5 py-0.5 font-semibold text-foreground transition-colors hover:bg-border disabled:cursor-default disabled:opacity-60"
      >
        <EyeClosedIcon className="icon-tinted size-3.5" />
        {balance.revealing ? shieldCopy.revealingBalance : shieldCopy.revealBalance}
      </button>
    );
  }
  return (
    <span>
      <span className="sr-only">{shieldCopy.balanceLabel[mode]}</span>
      {shieldCopy.balance(formatAmount(balance.amount, token.decimals), shownSymbol(mode, token))}
    </span>
  );
}

function ShareRow({ onShare }: { onShare: (percent: number) => void }) {
  return (
    <div role="group" aria-label={shieldCopy.shares} className="flex items-center gap-1.5">
      {SHARES.map((percent, index) => (
        <button
          key={percent}
          type="button"
          onClick={() => onShare(percent)}
          style={{ transitionDelay: `${index * 35}ms` }}
          className={cn(
            reveal,
            "cursor-pointer rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:scale-105 hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none"
          )}
        >
          {percent === 100 ? shieldCopy.max : `${percent}%`}
        </button>
      ))}
    </div>
  );
}

function SideBadge({ hidden }: { hidden: boolean }) {
  const Icon = hidden ? EyeClosedIcon : EyeIcon;
  return <Icon aria-hidden className={cn("size-4", hidden && "icon-tinted")} />;
}

export function ShieldCard() {
  const card = useShieldCard();
  const inputId = useId();
  const label = shieldCopy.from[card.mode];
  const getsHidden = card.mode === "shield";
  const note =
    card.mode === "shield"
      ? shieldCopy.note.shield
      : card.token?.key === NATIVE_KEY
        ? shieldCopy.note.unshieldBnb
        : shieldCopy.note.unshield;
  const received =
    card.token && card.amount !== null && card.amount > 0n
      ? formatAmount(card.amount, card.token.decimals)
      : "0";

  return (
    <TradeCard
      title={shieldCopy.title}
      tabs={<TradeTabs active="shield" />}
      className="max-w-[520px]"
    >
      <Segmented
        label={shieldCopy.modeLabel}
        value={card.mode}
        onChange={card.switchMode}
        options={[
          { value: "shield", label: shieldCopy.modes.shield, icon: shieldCopy.modes.shield },
          { value: "unshield", label: shieldCopy.modes.unshield, icon: shieldCopy.modes.unshield },
        ]}
        className="m-1 mb-2"
      />
      <div className="relative flex flex-col gap-1">
        <div className="group/panel flex flex-col gap-2 rounded-[20px] border border-border bg-surface p-4 transition-colors focus-within:border-foreground/15">
          <div className="flex h-8 items-center justify-between gap-3">
            <label htmlFor={inputId} className="text-sm font-semibold text-muted-foreground">
              {label}
            </label>
            {card.balance.status === "ready" && card.balance.amount > 0n && (
              <ShareRow onShare={card.fillShare} />
            )}
          </div>
          <div className="flex items-center gap-3">
            <input
              id={inputId}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="0"
              value={card.text}
              onChange={(event) => card.type(event.target.value.replace(",", "."))}
              aria-label={shieldCopy.amountLabel(label)}
              className="min-w-0 flex-1 bg-transparent text-4xl font-normal outline-none placeholder:text-faint-foreground"
            />
            <button
              type="button"
              onClick={() => card.setPicking(true)}
              aria-label={shieldCopy.pickToken}
              className={cn(
                "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full pr-3 font-semibold transition-colors",
                card.token
                  ? "border border-border bg-surface pl-1 shadow-panel hover:bg-surface-2"
                  : "bg-accent pl-4 text-accent-foreground hover:bg-accent-hover"
              )}
            >
              {card.token && <ChainTokenIcon token={card.token} />}
              <span className="text-lg">
                {card.token ? shownSymbol(card.mode, card.token) : shieldCopy.button.selectToken}
              </span>
              <ChevronDownIcon className="size-4" />
            </button>
          </div>
          <div className="flex h-6 items-center justify-end gap-3 text-sm text-muted-foreground">
            {card.token && (
              <BalanceLine mode={card.mode} token={card.token} balance={card.balance} />
            )}
          </div>
        </div>
        <span
          aria-hidden
          className="absolute top-1/2 left-1/2 z-10 inline-flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl border-4 border-surface bg-surface-3 text-foreground"
        >
          <ArrowDownIcon className="icon-tinted" />
        </span>
        <div className="flex flex-col gap-2 rounded-[20px] bg-surface-2 p-4">
          <p className="flex h-8 items-center text-sm font-semibold text-muted-foreground">
            {shieldCopy.to}
          </p>
          <p
            aria-live="polite"
            className="flex items-center gap-2 text-4xl font-normal text-foreground"
          >
            <span className="min-w-0 truncate">{received}</span>
          </p>
          <p className="flex h-6 items-center gap-1.5 text-sm text-muted-foreground">
            <SideBadge hidden={getsHidden} />
            {card.token &&
              (getsHidden
                ? shieldCopy.hiddenAmount(received, card.token.symbol)
                : shieldCopy.visibleAmount(received, visibleSymbol(card.token)))}
          </p>
        </div>
      </div>
      <p className="flex gap-2 px-2 pt-2 text-sm text-muted-foreground">
        <InfoCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{note}</span>
      </p>
      {card.pending && (
        <div
          role="status"
          className="mx-1 mt-2 flex items-center justify-between gap-3 rounded-[16px] bg-surface-2 p-3"
        >
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-foreground">{shieldCopy.pending.title}</p>
            <p className="text-muted-foreground">
              {shieldCopy.pending.body(card.pending.token.symbol)}
            </p>
          </div>
          <Button
            size="chip"
            disabled={card.finishPending.working}
            onClick={() =>
              card.pending &&
              card.finishPending.start(card.pending.unwrapTxHash, card.pending.token)
            }
          >
            {card.finishPending.working ? card.finishPending.label : shieldCopy.pending.finish}
          </Button>
        </div>
      )}
      {card.button.kind === "get-tokens" ? (
        <ButtonLink href="/faucet" size="main" className="mt-2">
          {buttonText(card.button, card.mode)}
        </ButtonLink>
      ) : (
        <Button
          size="main"
          className="mt-2"
          disabled={
            card.working ||
            !ACTIVE.has(card.button.kind) ||
            (card.button.kind === "reveal" && card.button.revealing)
          }
          onClick={card.press}
        >
          {card.working ? card.workingLabel : buttonText(card.button, card.mode)}
        </Button>
      )}
      <TokenPicker
        open={card.picking}
        onOpenChange={card.setPicking}
        selected={card.token?.key ?? null}
        onPick={card.pick}
        side={card.mode === "shield" ? "visible" : "hidden"}
      />
      <ConnectWalletDialog
        open={card.connectOpen}
        onOpenChange={card.setConnectOpen}
        wallets={card.wallet.wallets}
        connecting={card.wallet.connecting}
        onConnect={card.wallet.connect}
      />
    </TradeCard>
  );
}
