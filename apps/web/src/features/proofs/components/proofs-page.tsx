"use client";

import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { InfoNote } from "@/components/shared/info-note";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { Button } from "@/components/ui/button";
import { EyeClosedIcon } from "@/components/ui/icons";
import { proofsCopy } from "../copy";
import { type ProofsTab, useProofsPage } from "../hooks/use-proofs-page";
import { proofPath } from "../lib/proof";
import { LatestProof } from "./latest-proof";
import { MyProofs } from "./my-proofs";
import { ProofForm } from "./proof-form";

const TABS: readonly { value: ProofsTab; label: string; icon: string }[] = (
  ["create", "mine"] as const
).map((value) => ({ value, label: proofsCopy.tabs[value], icon: proofsCopy.tabs[value] }));

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[24px] bg-surface px-6 py-12 text-center text-base text-muted-foreground shadow-card">
      {children}
    </div>
  );
}

export function ProofsPage() {
  const page = useProofsPage();
  const state = page.wallet.state;
  const latest = page.latest;
  const connected = state.status === "connected";

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground">{proofsCopy.title}</h1>
          <p className="text-base text-muted-foreground">{proofsCopy.intro}</p>
        </div>
        <InfoNote icon={<EyeClosedIcon className="icon-tinted size-[18px]" />}>
          {proofsCopy.promise}
        </InfoNote>
      </header>

      {!page.available && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{proofsCopy.comingSoon}</p>
          <p>{proofsCopy.comingSoonHelp}</p>
        </Notice>
      )}

      {page.available && connected && (
        <Segmented
          label={proofsCopy.tabsLabel}
          value={page.tab}
          options={TABS}
          onChange={page.setTab}
        />
      )}

      {page.available && (!connected || page.tab === "create") && (
        <div key="create" className="flex motion-swap flex-col gap-5">
          {latest.status === "ready" ? (
            <LatestProof
              proof={latest.proof}
              copied={page.links.copied === proofPath(latest.proof.id)}
              onCopy={page.links.copy}
              onAnother={page.startAnother}
            />
          ) : (
            <ProofForm
              token={page.token}
              text={page.text}
              button={page.button}
              working={page.working}
              workingLabel={page.workingLabel}
              onType={page.type}
              onPickToken={() => page.setPicking(true)}
              onPress={page.press}
            />
          )}
          {(state.status === "disconnected" || state.status === "loading") && (
            <Notice>
              <p className="text-lg font-semibold text-foreground">{proofsCopy.connectTitle}</p>
              <Button onClick={() => page.setConnectOpen(true)}>{proofsCopy.connect}</Button>
            </Notice>
          )}
        </div>
      )}

      {page.available && connected && page.tab === "mine" && (
        <div key="mine" className="motion-swap">
          <MyProofs mine={page.mine} copied={page.links.copied} onCopy={page.links.copy} />
        </div>
      )}

      <TokenPicker
        open={page.picking}
        onOpenChange={page.setPicking}
        selected={page.token.key}
        onPick={page.pick}
      />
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
