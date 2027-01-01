"use client";

import { AddressAvatar } from "@/components/shared/address-avatar";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { WalletCheckingPill } from "@/components/shared/wallet-checking";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { layoutCopy } from "./copy";
import { useWalletMenu } from "./use-wallet-menu";
import { shortAddress } from "@/lib/address";
import { WalletPanel } from "./wallet-panel";

export function WalletMenu() {
  const {
    wallet,
    connectOpen,
    setConnectOpen,
    accountOpen,
    setAccountOpen,
    view,
    setView,
    power,
    switchWallet,
    disconnect,
    forgetGuest,
    copyAddress,
  } = useWalletMenu();
  const { state } = wallet;

  if (state.status === "loading") return <WalletCheckingPill />;

  if (state.status === "disconnected") {
    return (
      <>
        <Button onClick={() => setConnectOpen(true)}>{layoutCopy.connect}</Button>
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
    <Popover open={accountOpen} onOpenChange={setAccountOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          aria-label={layoutCopy.account}
          className="data-[state=open]:bg-surface-2"
        >
          <AddressAvatar address={state.address} className="size-6" />
          {shortAddress(state.address)}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        collisionPadding={12}
        className="w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-[24px] p-0"
      >
        <WalletPanel
          address={state.address}
          activeWallet={wallet.activeWallet}
          guest={
            wallet.isGuest ? { forgetting: wallet.forgettingGuest, onForget: forgetGuest } : null
          }
          view={view}
          onView={setView}
          power={power}
          onCopy={() => void copyAddress(state.address)}
          onSwitchWallet={switchWallet}
          onDisconnect={disconnect}
          onNavigate={() => setAccountOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
