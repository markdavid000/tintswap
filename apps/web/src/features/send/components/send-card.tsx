"use client";

import { cn } from "cn";
import { type ReactNode, useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { TokenPicker } from "@/components/shared/token-picker";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { Tint } from "@/components/shared/tint";
import { Button, ButtonLink } from "@/components/ui/button";
import { ChevronDownIcon, EyeClosedIcon, InfoCircleIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import { shortAddress } from "@/lib/address";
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

function Step({ number, label, htmlFor }: { number: string; label: string; htmlFor: string }) {
  return (
    <label htmlFor={htmlFor} className="flex items-center gap-2.5 text-sm font-semibold">
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-accent text-xs text-accent-foreground">
        {number}
      </span>
      <span className="text-foreground">{label}</span>
    </label>
  );
}

function WhoRow({
  avatar,
  name,
  help,
  children,
}: {
  avatar: ReactNode;
  name: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 rounded-[16px] bg-surface-2 px-3 py-3">
      {avatar}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{name}</span>
        {help && <span className="block text-xs text-muted-foreground">{help}</span>}
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{children}</span>
    </li>
  );
}

function WhoSees({
  account,
  recipient,
  shown,
}: {
  account: string | null;
  recipient: string | null;
  shown: string | null;
}) {
  const blank = (
    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-3 text-muted-foreground">
      <EyeClosedIcon className="size-4" />
    </span>
  );
  return (
    <aside
      aria-label={sendCopy.whoTitle}
      className="flex flex-col gap-3 rounded-[24px] bg-surface p-4 shadow-card"
    >
      <h2 className="px-1 text-base font-semibold">{sendCopy.whoTitle}</h2>
      <ul className="flex flex-col gap-2">
        <WhoRow
          avatar={account ? <AddressAvatar address={account} className="size-9" /> : blank}
          name={sendCopy.whoYou}
        >
          {shown ?? <span className="font-normal text-muted-foreground">{sendCopy.whoSeesIt}</span>}
        </WhoRow>
        <WhoRow
          avatar={recipient ? <AddressAvatar address={recipient} className="size-9" /> : blank}
          name={recipient ? shortAddress(recipient) : sendCopy.whoThem}
          help={recipient ? sendCopy.whoThem : sendCopy.whoThemEmpty}
        >
          {shown ?? <span className="font-normal text-muted-foreground">{sendCopy.whoSeesIt}</span>}
        </WhoRow>
        <WhoRow
          avatar={
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-3">
              <EyeClosedIcon className="icon-tinted size-4" />
            </span>
          }
          name={sendCopy.whoEveryone}
          help={sendCopy.whoEveryoneHelp}
        >
          <Tint sealed>{shown ?? sendCopy.whoPlaceholder}</Tint>
        </WhoRow>
      </ul>
    </aside>
  );
}

export function SendCard() {
  const card = useSendCard();
  const amountId = useId();
  const toId = useId();
  const shown =
    card.token && card.amount !== null && card.amount > 0n
      ? sendCopy.balance(formatAmount(card.amount, card.token.decimals), card.token.symbol)
      : null;

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{sendCopy.title}</h1>
        <p className="text-muted-foreground">{sendCopy.intro}</p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section
          aria-label={sendCopy.formLabel}
          className="flex flex-col gap-2 rounded-[24px] bg-surface p-2 shadow-card"
        >
          <div className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-4">
            <Step number={sendCopy.stepTo} label={sendCopy.toLabel} htmlFor={toId} />
            <div className="flex items-center gap-3">
              {card.recipient && (
                <AddressAvatar address={card.recipient} className="size-8 shrink-0" />
              )}
              <input
                id={toId}
                autoComplete="off"
                spellCheck={false}
                placeholder={sendCopy.toPlaceholder}
                value={card.to}
                onChange={(event) => card.setTo(event.target.value)}
                aria-label={sendCopy.toField}
                className="min-w-0 flex-1 bg-transparent font-mono text-lg outline-none placeholder:font-sans placeholder:text-faint-foreground"
              />
            </div>
          </div>
          <div className="group/panel flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-4 transition-colors focus-within:border-foreground/15">
            <div className="flex h-8 items-center justify-between gap-3">
              <Step number={sendCopy.stepAmount} label={sendCopy.amountLabel} htmlFor={amountId} />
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
                className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface pr-3 pl-1 font-semibold shadow-panel transition-colors hover:bg-surface-2"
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
          <p className="flex gap-2 px-2 pt-1 text-sm text-muted-foreground">
            <InfoCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{sendCopy.note}</span>
          </p>
          {card.button.kind === "get-tokens" ? (
            <ButtonLink href="/faucet" size="main">
              {buttonText(card.button)}
            </ButtonLink>
          ) : (
            <Button
              size="main"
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
        </section>
        <WhoSees account={card.account} recipient={card.recipient} shown={shown} />
      </div>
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
    </div>
  );
}
