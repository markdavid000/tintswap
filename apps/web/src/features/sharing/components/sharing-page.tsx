"use client";

import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { WalletCheckingPanel } from "@/components/shared/wallet-checking";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { sharingCopy } from "../copy";
import { type SharingTab, useSharingPage } from "../hooks/use-sharing-page";
import { GiveAccess } from "./give-access";
import { SharedWithYou } from "./shared-with-you";

const TABS: readonly { value: SharingTab; label: string; icon: string }[] = (
  ["give", "received"] as const
).map((value) => ({ value, label: sharingCopy.tabs[value], icon: sharingCopy.tabs[value] }));

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[24px] bg-surface px-6 py-12 text-center text-muted-foreground shadow-card">
      {children}
    </div>
  );
}

export function SharingPage() {
  const page = useSharingPage();
  const state = page.wallet.state;

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{sharingCopy.title}</h1>
        <p className="text-base text-muted-foreground">{sharingCopy.intro}</p>
      </header>

      {state.status === "loading" && <WalletCheckingPanel />}

      {state.status === "disconnected" && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{sharingCopy.connectTitle}</p>
          <Button onClick={() => page.setConnectOpen(true)}>{sharingCopy.connect}</Button>
        </Notice>
      )}

      {state.status === "wrong-network" && (
        <Notice>
          <Button onClick={page.wallet.switchNetwork}>{sharingCopy.switchNetwork}</Button>
        </Notice>
      )}

      {state.status === "connected" && (
        <>
          <Segmented
            label={sharingCopy.tabsLabel}
            value={page.tab}
            options={TABS}
            onChange={page.setTab}
          />
          <div key={page.tab} className="motion-swap">
            {page.tab === "give" ? <GiveAccess wallet={state} /> : <SharedWithYou wallet={state} />}
          </div>
        </>
      )}

      <ConnectWalletDialog
        open={page.connectOpen}
        onOpenChange={page.setConnectOpen}
        wallets={page.wallet.wallets}
        connecting={page.wallet.connecting}
        onConnect={page.wallet.connect}
      />
    </div>
  );
}
