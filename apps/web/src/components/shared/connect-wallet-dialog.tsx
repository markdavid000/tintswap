"use client";

import Image from "next/image";
import { useId } from "react";
import type { WalletOption } from "@/hooks/use-wallet";
import { GUEST_CONNECTOR_ID } from "@/lib/guest-connector";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WrenchIcon } from "@/components/ui/icons";
import { sharedCopy } from "./copy";

const GET_WALLET_URL = "https://metamask.io/download";

interface ConnectWalletDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: readonly WalletOption[];
  connecting: boolean;
  onConnect: (id: string) => void;
}

export function ConnectWalletDialog({
  open,
  onOpenChange,
  wallets,
  connecting,
  onConnect,
}: ConnectWalletDialogProps) {
  const guestId = useId();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-5">
        <DialogTitle className="text-lg font-semibold">{sharedCopy.wallet.title}</DialogTitle>
        <DialogDescription className="sr-only">{sharedCopy.wallet.title}</DialogDescription>
        {wallets.length === 0 ? (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-muted-foreground">{sharedCopy.wallet.none}</p>
            <a
              href={GET_WALLET_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center justify-center rounded-[20px] bg-accent font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              {sharedCopy.wallet.getWallet}
            </a>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {wallets.map((wallet) => (
              <li key={wallet.id}>
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => {
                    onConnect(wallet.id);
                    onOpenChange(false);
                  }}
                  className="flex h-14 w-full cursor-pointer items-center gap-3 rounded-2xl bg-surface-2 px-4 text-left font-semibold transition-colors hover:bg-surface-3 disabled:cursor-default disabled:opacity-60"
                >
                  {wallet.icon ? (
                    <Image
                      unoptimized
                      src={wallet.icon}
                      alt=""
                      width={32}
                      height={32}
                      className="rounded-lg"
                    />
                  ) : (
                    <span aria-hidden className="size-8 rounded-lg bg-accent-soft" />
                  )}
                  {wallet.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-dashed border-border pt-4">
          <button
            type="button"
            disabled={connecting}
            aria-labelledby={`${guestId}-title`}
            aria-describedby={`${guestId}-note`}
            onClick={() => {
              onConnect(GUEST_CONNECTOR_ID);
              onOpenChange(false);
            }}
            className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-success/40 bg-success-soft/50 px-4 py-3 text-left transition-colors outline-none hover:bg-success-soft focus-visible:ring-4 focus-visible:ring-accent/25 disabled:cursor-default disabled:opacity-60"
          >
            <span
              aria-hidden
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface text-success"
            >
              <WrenchIcon className="size-[18px]" />
            </span>
            <span className="flex flex-col gap-0.5">
              <span id={`${guestId}-title`} className="font-semibold">
                {sharedCopy.wallet.guest.try}
              </span>
              <span
                id={`${guestId}-note`}
                className="text-[15px] text-muted-foreground md:text-base"
              >
                {sharedCopy.wallet.guest.note}
              </span>
            </span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
