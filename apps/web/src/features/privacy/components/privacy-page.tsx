"use client";

import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { WalletCheckingPanel } from "@/components/shared/wallet-checking";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { privacyCopy } from "../copy";
import { type PrivacyTab, usePrivacyPage } from "../hooks/use-privacy-page";
import { BalanceCompare } from "./balance-compare";
import { PublicActivity } from "./public-activity";
import { WhoSeesTable } from "./who-sees-table";

const TABS: readonly { value: PrivacyTab; label: string; icon: string }[] = (
  ["balances", "activity", "who"] as const
).map((value) => ({ value, label: privacyCopy.tabs[value], icon: privacyCopy.tabs[value] }));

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
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{privacyCopy.title}</h1>
        <p className="text-base text-muted-foreground">{privacyCopy.intro}</p>
      </header>

      <Segmented
        label={privacyCopy.tabsLabel}
        value={page.tab}
        options={TABS}
        onChange={page.setTab}
      />

      <section
        key={page.tab}
        aria-label={privacyCopy.tabs[page.tab]}
        className="flex motion-swap flex-col gap-4"
      >
        {page.tab === "who" && <WhoSeesTable />}

        {page.tab !== "who" && status === "loading" && <WalletCheckingPanel />}

        {page.tab !== "who" && status === "disconnected" && (
          <Notice>
            <p className="text-lg font-semibold text-foreground">{privacyCopy.connectTitle}</p>
            <Button onClick={() => page.setConnectOpen(true)}>{privacyCopy.connect}</Button>
          </Notice>
        )}

        {page.tab !== "who" && status === "wrong-network" && (
          <Notice>
            <Button onClick={page.wallet.switchNetwork}>{privacyCopy.switchNetwork}</Button>
          </Notice>
        )}

        {page.tab === "balances" && status === "connected" && (
          <BalanceCompare codes={page.codes} hidden={page.hidden} />
        )}

        {page.tab === "activity" && status === "connected" && (
          <PublicActivity activity={page.activity} record={page.record} hasMore={page.hasMore} />
        )}
      </section>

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
