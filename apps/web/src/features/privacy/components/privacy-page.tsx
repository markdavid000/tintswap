"use client";

import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Button } from "@/components/ui/button";
import { privacyCopy } from "../copy";
import { usePrivacyPage } from "../hooks/use-privacy-page";
import { BalanceCompare } from "./balance-compare";
import { PublicRecord } from "./public-record";
import { WhoSeesTable } from "./who-sees-table";

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[24px] bg-surface px-6 py-12 text-center text-muted-foreground shadow-card">
      {children}
    </div>
  );
}

export function PrivacyPage() {
  const page = usePrivacyPage();
  const status = page.wallet.state.status;

  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{privacyCopy.title}</h1>
        <p className="text-muted-foreground">{privacyCopy.intro}</p>
      </header>

      {(status === "disconnected" || status === "loading") && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{privacyCopy.connectTitle}</p>
          <Button onClick={() => page.setConnectOpen(true)}>{privacyCopy.connect}</Button>
        </Notice>
      )}

      {status === "wrong-network" && (
        <Notice>
          <Button onClick={page.wallet.switchNetwork}>{privacyCopy.switchNetwork}</Button>
        </Notice>
      )}

      {status === "connected" && (
        <>
          <section aria-label={privacyCopy.balances.title} className="flex flex-col gap-3">
            <h2 className="px-2 text-xl font-semibold">{privacyCopy.balances.title}</h2>
            <BalanceCompare codes={page.codes} hidden={page.hidden} />
          </section>
          <PublicRecord activity={page.activity} record={page.record} hasMore={page.hasMore} />
        </>
      )}

      <WhoSeesTable />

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
