"use client";

import { cn } from "cn";
import { useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { ChevronDownIcon, EyeClosedIcon, InfoCircleIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import { formatAmount } from "@/lib/amount";
import { type SendButton, useSendCard } from "../hooks/use-send-card";
import { sendCopy } from "../copy";

const SHARES = [25, 50, 75, 100] as const;

const ACTIVE: ReadonlySet<SendButton["kind"]> = new Set([
  "connect",
  "switch",
  "reveal",
  "balance-failed",
  "go",
]);

const reveal =
  "translate-y-1 opacity-0 transition-[opacity,translate,scale] duration-300 ease-(--ease-out-soft) group-focus-within/panel:translate-y-0 group-focus-within/panel:opacity-100 group-hover/panel:translate-y-0 group-hover/panel:opacity-100";

function buttonText(button: SendButton) {
  switch (button.kind) {
    case "select-token":
      return sendCopy.button.selectToken;
    case "get-tokens":
      return sendCopy.button.getTokens(button.token.symbol);
    case "enter-amount":
      return sendCopy.button.enterAmount;
    case "enter-address":
      return sendCopy.button.enterAddress;
    case "bad-address":
      return sendCopy.button.badAddress;
    case "connect":
      return sendCopy.button.connect;
    case "switch":
      return sendCopy.button.switchNetwork;
    case "self":
      return sendCopy.button.self;
    case "reveal":
      return button.revealing ? sendCopy.button.revealing : sendCopy.button.reveal;
    case "checking-balance":
      return sendCopy.button.checkingBalance;
    case "balance-failed":
      return sendCopy.button.balanceFailed;
    case "not-enough":
      return sendCopy.button.notEnough(button.token.symbol);
    case "go":
      return sendCopy.button.send(button.token.symbol);
  }
}

function BalanceLine({ token, balance }: { token: AppToken; balance: HiddenBalance }) {
  if (balance.status === "none") return null;
  if (balance.status === "loading") {
    return (
      <span
        aria-label={sendCopy.balanceLabel}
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
        {sendCopy.balanceFailed}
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
        {balance.revealing ? sendCopy.revealingBalance : sendCopy.revealBalance}
      </button>
    );
  }
  return (
    <span>
      <span className="sr-only">{sendCopy.balanceLabel}</span>
      {sendCopy.balance(formatAmount(balance.amount, token.decimals), token.symbol)}
    </span>
  );
}

function ShareRow({ onShare }: { onShare: (percent: number) => void }) {
  return (
    <div role="group" aria-label={sendCopy.shares} className="flex items-center gap-1.5">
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
          {percent === 100 ? sendCopy.max : `${percent}%`}
        </button>
      ))}
    </div>
  );
}

export function SendCard() {
  const card = useSendCard();
  const amountId = useId();
  const toId = useId();

  return (
    <TradeCard title={sendCopy.title} className="max-w-[520px]">
      <div className="group/panel flex flex-col gap-2 rounded-[20px] border border-border bg-surface p-4 transition-colors focus-within:border-foreground/15">
        <div className="flex h-8 items-center justify-between gap-3">
          <label htmlFor={amountId} className="text-sm font-semibold text-muted-foreground">
            {sendCopy.amountLabel}
          </label>
          {card.balance.status === "revealed" && card.balance.amount > 0n && (
            <ShareRow onShare={card.fillShare} />
          )}
        </div>
        <div className="flex items-center gap-3">
          <input
            id={amountId}
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="0"
            value={card.text}
            onChange={(event) => card.type(event.target.value.replace(",", "."))}
            aria-label={sendCopy.amountField}
            className="min-w-0 flex-1 bg-transparent text-4xl font-normal outline-none placeholder:text-faint-foreground"
          />
          <button
            type="button"
            onClick={() => card.setPicking(true)}
            aria-label={sendCopy.pickToken}
            className={cn(
              "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full pr-3 font-semibold transition-colors",
              card.token
                ? "border border-border bg-surface pl-1 shadow-panel hover:bg-surface-2"
                : "bg-accent pl-4 text-accent-foreground hover:bg-accent-hover"
            )}
          >
            {card.token && <ChainTokenIcon token={card.token} />}
            <span className="text-lg">
              {card.token ? card.token.symbol : sendCopy.button.selectToken}
            </span>
            <ChevronDownIcon className="size-4" />
          </button>
        </div>
        <div className="flex h-6 items-center justify-end gap-3 text-sm text-muted-foreground">
          {card.token && <BalanceLine token={card.token} balance={card.balance} />}
        </div>
      </div>
      <div className="flex flex-col gap-2 rounded-[20px] bg-surface-2 p-4">
        <label htmlFor={toId} className="text-sm font-semibold text-muted-foreground">
          {sendCopy.toLabel}
        </label>
        <input
          id={toId}
          autoComplete="off"
          spellCheck={false}
          placeholder={sendCopy.toPlaceholder}
          value={card.to}
          onChange={(event) => card.setTo(event.target.value)}
          aria-label={sendCopy.toField}
          className="min-w-0 bg-transparent font-mono text-lg outline-none placeholder:font-sans placeholder:text-faint-foreground"
        />
      </div>
      <p className="flex gap-2 px-2 pt-2 text-sm text-muted-foreground">
        <InfoCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{sendCopy.note}</span>
      </p>
      {card.button.kind === "get-tokens" ? (
        <ButtonLink href="/faucet" size="main" className="mt-2">
          {buttonText(card.button)}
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
          {card.working ? card.workingLabel : buttonText(card.button)}
        </Button>
      )}
      <TokenPicker
        open={card.picking}
        onOpenChange={card.setPicking}
        selected={card.token?.key ?? null}
        onPick={card.pick}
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
