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
          <span aria-hidden className="size-5 rounded-full bg-gradient-to-br from-accent to-tint" />
          {shortAddress(state.address)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex flex-col gap-2">
        <p className="font-semibold">{shortAddress(state.address)}</p>
        <Button variant="outline" onClick={() => copyAddress(state.address)}>
          <CopyIcon className="icon-tinted" />
          {layoutCopy.copyAddress}
        </Button>
        <Button variant="ghost" onClick={wallet.disconnect}>
          <LogoutIcon />
          {layoutCopy.disconnect}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
