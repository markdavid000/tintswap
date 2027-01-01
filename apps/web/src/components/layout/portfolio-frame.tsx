"use client";

import type { ReactNode } from "react";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Pulse, WalletCheckingPanel } from "@/components/shared/wallet-checking";
import { Button } from "@/components/ui/button";
import { shortAddress } from "@/lib/address";
import { portfolioFrameCopy as copy } from "./copy";
import { PortfolioTabs } from "./portfolio-tabs";
import { usePortfolioFrame } from "./use-portfolio-frame";

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[24px] bg-surface px-6 py-12 text-center text-muted-foreground shadow-card">
      {children}
    </div>
  );
}

export function PortfolioFrame({ children }: { children: ReactNode }) {
  const { wallet, connectOpen, setConnectOpen } = usePortfolioFrame();
  const { state } = wallet;

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
      {state.status === "connected" && (
        <header className="flex items-center gap-4">
          <h1 className="sr-only">{copy.title}</h1>
          <AddressAvatar address={state.address} className="size-14" />
          <p
            aria-label={copy.wallet}
            className="font-heading text-2xl font-semibold tracking-tight tabular-nums"
          >
            {shortAddress(state.address)}
          </p>
        </header>
      )}

      {state.status === "loading" && (
        <header className="flex items-center gap-4">
          <h1 className="sr-only">{copy.title}</h1>
          <Pulse className="size-14" />
          <Pulse className="h-8 w-44" />
        </header>
      )}

      {(state.status === "disconnected" || state.status === "wrong-network") && (
        <header className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground">{copy.title}</h1>
          <p className="text-muted-foreground">{copy.intro}</p>
        </header>
      )}

      <PortfolioTabs />

      {state.status === "loading" && <WalletCheckingPanel />}

      {state.status === "disconnected" && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{copy.connectTitle}</p>
          <Button onClick={() => setConnectOpen(true)}>{copy.connect}</Button>
        </Notice>
      )}

      {state.status === "wrong-network" && (
        <Notice>
          <Button disabled={wallet.switching} onClick={wallet.switchNetwork}>
            {copy.switchNetwork}
          </Button>
        </Notice>
      )}

      {state.status === "connected" && children}

      <ConnectWalletDialog
        open={connectOpen}
        onOpenChange={setConnectOpen}
        wallets={wallet.wallets}
        connecting={wallet.connecting}
        onConnect={wallet.connect}
      />
    </div>
  );
}
