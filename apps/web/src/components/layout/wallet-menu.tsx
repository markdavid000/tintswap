"use client";

import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Button } from "@/components/ui/button";
import { CopyIcon, LogoutIcon } from "@/components/ui/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { layoutCopy } from "./copy";
import { useWalletMenu } from "./use-wallet-menu";

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function WalletMenu() {
  const { wallet, connectOpen, setConnectOpen, accountOpen, setAccountOpen, copyAddress } =
    useWalletMenu();
  const { state } = wallet;

  if (state.status === "loading") {
    return <span aria-hidden className="h-10 w-32 animate-pulse rounded-full bg-surface-2" />;
  }

  if (state.status === "disconnected") {
    return (
      <>
        <Button variant="soft" onClick={() => setConnectOpen(true)}>
          {layoutCopy.connect}
        </Button>
        <ConnectWalletDialog
          open={connectOpen}
          onOpenChange={setConnectOpen}
          wallets={wallet.wallets}
          connecting={wallet.connecting}
          onConnect={wallet.connect}
        />
      </>
    );
  }

  if (state.status === "wrong-network") {
    return (
      <Button
        variant="soft"
        className="bg-hidden-soft text-hidden"
        disabled={wallet.switching}
        onClick={wallet.switchNetwork}
      >
        {layoutCopy.switchNetwork}
      </Button>
    );
  }

  return (
    <>
      <Button
        variant="outline"
        aria-label={layoutCopy.account}
        onClick={() => setAccountOpen(true)}
      >
        <span
          aria-hidden
          className="size-5 rounded-full bg-linear-to-br from-accent-bright via-accent to-lilac"
        />
        {shortAddress(state.address)}
      </Button>
      <Dialog open={accountOpen} onOpenChange={setAccountOpen}>
        <DialogContent className="flex flex-col items-center gap-0 px-6 pt-9 pb-7 sm:max-w-[400px]">
          <DialogTitle className="sr-only">{layoutCopy.account}</DialogTitle>
          <DialogDescription className="sr-only">{state.address}</DialogDescription>
          <span
            aria-hidden
            className="size-20 rounded-full bg-linear-to-br from-accent-bright via-accent to-lilac shadow-glass"
          />
          <p className="mt-5 font-heading text-2xl font-semibold tracking-tight tabular-nums">
            {shortAddress(state.address)}
          </p>
          <div className="mt-8 flex items-center gap-5">
            <button
              type="button"
              aria-label={layoutCopy.copyAddress}
              title={layoutCopy.copyAddress}
              onClick={() => void copyAddress(state.address)}
              className="inline-flex size-14 cursor-pointer items-center justify-center rounded-2xl bg-accent-soft text-accent transition-[background-color,scale] duration-150 outline-none hover:bg-accent/15 focus-visible:ring-4 focus-visible:ring-accent/25 active:scale-95"
            >
              <CopyIcon className="size-6" />
            </button>
            <button
              type="button"
              aria-label={layoutCopy.disconnect}
              title={layoutCopy.disconnect}
              onClick={() => {
                setAccountOpen(false);
                wallet.disconnect();
              }}
              className="inline-flex size-14 cursor-pointer items-center justify-center rounded-2xl bg-danger-soft text-danger transition-[background-color,scale] duration-150 outline-none hover:bg-danger/20 focus-visible:ring-4 focus-visible:ring-danger/25 active:scale-95"
            >
              <LogoutIcon className="size-6" />
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
