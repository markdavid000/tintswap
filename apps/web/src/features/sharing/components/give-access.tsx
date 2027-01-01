"use client";

import { WalletCheckingLabel } from "@/components/shared/wallet-checking";
import { type ReactNode, useId } from "react";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { InfoTip } from "@/components/shared/info-tip";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import type { WalletState } from "@/hooks/use-wallet";
import { sharingCopy } from "../copy";
import { type ShareButton, useShareForm } from "../hooks/use-share-form";
import { SHARE_DURATIONS } from "../lib/durations";
import { AccessRow } from "./access-row";
import { ShareConfirmDialog } from "./share-confirm-dialog";

const copy = sharingCopy.give;

const DURATIONS = SHARE_DURATIONS.map((value) => ({
  value,
  label: copy.durations[value],
  icon: copy.durations[value],
}));

const LABELS: Record<ShareButton, ReactNode> = {
  "enter-address": copy.button.enterAddress,
  "bad-address": copy.button.badAddress,
  "checking-wallet": <WalletCheckingLabel />,
  connect: copy.button.connect,
  switch: copy.button.switchNetwork,
  self: copy.button.self,
  share: copy.button.share,
};

export function GiveAccess({ wallet }: { wallet: WalletState }) {
  const form = useShareForm(wallet);
  const addressId = useId();
  const titleId = useId();
  const owner = form.owner;

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby={titleId}
        className="flex flex-col gap-2 rounded-[24px] bg-surface p-2 shadow-card"
      >
        <div className="flex items-center justify-between gap-2 pt-1 pr-1 pl-3">
          <h2 id={titleId} className="text-lg font-semibold">
            {copy.title}
          </h2>
          <InfoTip label={copy.about}>{copy.note}</InfoTip>
        </div>
        <div className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-4">
          <label htmlFor={addressId} className="text-sm font-semibold text-muted-foreground">
            {copy.addressLabel}
          </label>
          <div className="flex items-center gap-3">
            {form.recipient && (
              <AddressAvatar address={form.recipient} className="size-8 shrink-0" />
            )}
            <input
              id={addressId}
              autoComplete="off"
              spellCheck={false}
              placeholder={copy.addressPlaceholder}
              value={form.to}
              onChange={(event) => form.setTo(event.target.value)}
              className="min-w-0 flex-1 bg-transparent font-mono text-lg outline-none placeholder:font-sans placeholder:text-faint-foreground"
            />
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-[20px] border border-border p-4">
          <span className="text-sm font-semibold text-muted-foreground">{copy.durationLabel}</span>
          <Segmented
            label={copy.durationLabel}
            value={form.duration}
            options={DURATIONS}
            onChange={form.setDuration}
          />
        </div>
        <Button
          size="main"
          disabled={form.working || form.button !== "share"}
          onClick={form.review}
        >
          {form.working ? form.workingLabel : LABELS[form.button]}
        </Button>
        <ShareConfirmDialog
          open={form.confirming}
          onOpenChange={form.setConfirming}
          recipient={form.recipient}
          length={copy.durations[form.duration]}
          onConfirm={form.share}
        />
      </section>

      <section aria-label={copy.listTitle} className="flex flex-col gap-3">
        <h2 className="px-2 text-lg font-semibold">{copy.listTitle}</h2>
        {owner && form.shared.list.length > 0 ? (
          <ul className="flex flex-col gap-1 rounded-[24px] bg-surface p-2 shadow-card">
            {form.shared.list.map((delegate) => (
              <AccessRow
                key={delegate}
                owner={owner}
                delegate={delegate}
                onForget={form.shared.remove}
              />
            ))}
          </ul>
        ) : (
          <p className="rounded-[24px] bg-surface px-5 py-6 text-center text-base text-muted-foreground shadow-card">
            {copy.listEmpty}
          </p>
        )}
      </section>
    </div>
  );
}
