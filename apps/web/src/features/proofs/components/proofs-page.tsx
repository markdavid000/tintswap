"use client";

import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { TokenPicker } from "@/components/shared/token-picker";
import { Button } from "@/components/ui/button";
import { EyeClosedIcon } from "@/components/ui/icons";
import { proofsCopy } from "../copy";
import { useProofsPage } from "../hooks/use-proofs-page";
import { proofPath } from "../lib/proof";
import { MyProofs } from "./my-proofs";
import { ProofForm } from "./proof-form";
import { ProofRow } from "./proof-row";

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[24px] bg-surface px-6 py-12 text-center text-muted-foreground shadow-card">
      {children}
    </div>
  );
}

export function ProofsPage() {
  const page = useProofsPage();
  const state = page.wallet.state;
  const latest = page.latest;

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{proofsCopy.title}</h1>
        <p className="text-muted-foreground">{proofsCopy.intro}</p>
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-foreground">
          <EyeClosedIcon aria-hidden className="icon-tinted size-4 shrink-0" />
          {proofsCopy.promise}
        </p>
      </header>

      {!page.available && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{proofsCopy.comingSoon}</p>
          <p>{proofsCopy.comingSoonHelp}</p>
        </Notice>
      )}

      {page.available && (
        <>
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

          {latest.status === "ready" && (
            <section aria-label={proofsCopy.latestTitle} className="flex flex-col gap-3">
              <h2 className="px-2 text-xl font-semibold">{proofsCopy.latestTitle}</h2>
              <ul className="rounded-[24px] bg-surface p-2 shadow-card">
                <ProofRow
                  proof={latest.proof}
                  copied={page.links.copied === proofPath(latest.proof.id)}
                  onCopy={page.links.copy}
                />
              </ul>
            </section>
          )}

          {state.status === "connected" && (
            <MyProofs mine={page.mine} copied={page.links.copied} onCopy={page.links.copy} />
          )}
          {(state.status === "disconnected" || state.status === "loading") && (
            <Notice>
              <p className="text-lg font-semibold text-foreground">{proofsCopy.connectTitle}</p>
              <Button onClick={() => page.setConnectOpen(true)}>{proofsCopy.connect}</Button>
            </Notice>
          )}
        </>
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
