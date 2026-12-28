"use client";

import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { layoutCopy } from "./copy";
import { useWalletMenu } from "./use-wallet-menu";
import { WalletPanel, shortAddress } from "./wallet-panel";

export function WalletMenu() {
  const {
    wallet,
    connectOpen,
    setConnectOpen,
    accountOpen,
    setAccountOpen,
    view,
    setView,
    switchWallet,
    disconnect,
    copyAddress,
  } = useWalletMenu();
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
        <DialogContent className="overflow-hidden p-0 sm:max-w-[400px]">
          <WalletPanel
            address={state.address}
            activeWallet={wallet.activeWallet}
            view={view}
            onView={setView}
            onCopy={() => void copyAddress(state.address)}
            onSwitchWallet={switchWallet}
            onDisconnect={disconnect}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
