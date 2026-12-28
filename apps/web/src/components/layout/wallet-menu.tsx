"use client";

import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Button } from "@/components/ui/button";
import { CopyIcon, LogoutIcon } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { layoutCopy } from "./copy";
import { useWalletMenu } from "./use-wallet-menu";

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function WalletMenu() {
  const { wallet, connectOpen, setConnectOpen, copyAddress } = useWalletMenu();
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
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" aria-label={layoutCopy.account}>
          <span
            aria-hidden
            className="size-5 rounded-full bg-linear-to-br from-accent-bright via-accent to-lilac"
          />
          {shortAddress(state.address)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto min-w-72 p-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="size-9 shrink-0 rounded-full bg-linear-to-br from-accent-bright via-accent to-lilac"
          />
          <p className="flex-1 font-semibold tabular-nums">{shortAddress(state.address)}</p>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={layoutCopy.copyAddress}
              title={layoutCopy.copyAddress}
              onClick={() => void copyAddress(state.address)}
            >
              <CopyIcon className="icon-tinted" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={layoutCopy.disconnect}
              title={layoutCopy.disconnect}
              onClick={wallet.disconnect}
            >
              <LogoutIcon className="icon-tinted" />
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
