"use client";

import { WalletCheckingLabel } from "@/components/shared/wallet-checking";
import { type ReactNode, useId } from "react";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { Tint } from "@/components/shared/tint";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button } from "@/components/ui/button";
import type { WalletState } from "@/hooks/use-wallet";
import { formatAmount, formatCompact } from "@/lib/amount";
import { sharingCopy } from "../copy";
import { type ReceivedButton, useSharedWithYou } from "../hooks/use-shared-with-you";
import { formatEnd } from "../lib/durations";

const copy = sharingCopy.received;

const LABELS: Record<ReceivedButton, ReactNode> = {
  "enter-address": copy.button.enterAddress,
  "bad-address": copy.button.badAddress,
  "checking-wallet": <WalletCheckingLabel />,
  connect: copy.button.connect,
  switch: copy.button.switchNetwork,
  self: copy.button.self,
  checking: copy.button.checking,
  "check-failed": copy.failed,
  "no-access": copy.button.noAccess,
  reveal: copy.button.reveal,
};

const ACTIVE: ReadonlySet<ReceivedButton> = new Set(["reveal", "check-failed"]);

export function SharedWithYou({ wallet }: { wallet: WalletState }) {
  const view = useSharedWithYou(wallet);
  const addressId = useId();
  const titleId = useId();
  const access = view.access;

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2 rounded-[24px] bg-surface p-2 shadow-card"
    >
      <h2 id={titleId} className="px-3 pt-2 pb-1 text-lg font-semibold">
        {copy.title}
      </h2>
      <div className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-4">
        <label htmlFor={addressId} className="text-sm font-semibold text-muted-foreground">
          {copy.addressLabel}
        </label>
        <div className="flex items-center gap-3">
          {view.owner && <AddressAvatar address={view.owner} className="size-8 shrink-0" />}
          <input
            id={addressId}
            autoComplete="off"
            spellCheck={false}
            placeholder={copy.addressPlaceholder}
            value={view.text}
            onChange={(event) => view.setText(event.target.value)}
            className="min-w-0 flex-1 bg-transparent font-mono text-lg outline-none placeholder:font-sans placeholder:text-faint-foreground"
          />
        </div>
      </div>

      <div aria-live="polite" className="flex flex-col gap-1 px-1">
        {access.status === "none" && (
          <p className="px-2 py-2 text-base text-muted-foreground">{copy.noAccess}</p>
        )}
        {access.status === "active" && (
          <p className="px-2 py-2 text-base font-semibold text-success">
            {access.end.kind === "forever"
              ? copy.activeForever
              : copy.activeUntil(formatEnd(access.end.date))}
          </p>
        )}
        {access.status === "active" && view.codes.status === "failed" && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 px-2 py-2 text-base text-muted-foreground"
          >
            {copy.codesFailed}
            <Button size="chip" variant="outline" onClick={view.codes.retry}>
              {copy.retry}
            </Button>
          </div>
        )}
        {access.status === "active" &&
          view.codes.status === "ready" &&
          view.codes.held.length === 0 && (
            <p className="px-2 py-2 text-base text-muted-foreground">{copy.holdsNothing}</p>
          )}
        {access.status === "active" &&
          view.codes.status === "ready" &&
          view.codes.held.length > 0 && (
            <ul className="flex flex-col gap-1">
              {view.codes.held.map(({ token }) => (
                <li
                  key={token.key}
                  className="flex items-center gap-3 rounded-[16px] px-2 py-2.5 hover:bg-surface-2"
                >
                  <TokenIcon token={token} size={28} />
                  <span className="flex-1 font-semibold">{token.symbol}</span>
                  <span
                    className="font-semibold tabular-nums"
                    title={
                      view.revealed
                        ? formatAmount(view.revealed.get(token.key) ?? 0n, token.decimals)
                        : undefined
                    }
                  >
                    <Tint sealed={view.revealed === null}>
                      {formatCompact(view.revealed?.get(token.key) ?? 0n, token.decimals)}
                    </Tint>
                  </span>
                </li>
              ))}
            </ul>
          )}
      </div>

      <Button size="main" disabled={view.working || !ACTIVE.has(view.button)} onClick={view.press}>
        {view.working ? view.workingLabel : LABELS[view.button]}
      </Button>
    </section>
  );
}
