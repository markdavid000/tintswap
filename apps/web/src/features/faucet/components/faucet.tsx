"use client";

import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { faucetCopy } from "../copy";
import { useFaucet, type FaucetMode } from "../hooks/use-faucet";
import { ClaimBar } from "./claim-bar";
import { FeePanel } from "./fee-panel";
import { TokenCard } from "./token-card";

const MODES: readonly { value: FaucetMode; label: string; icon: string }[] = [
  { value: "hidden", label: faucetCopy.hidden, icon: faucetCopy.hidden },
  { value: "visible", label: faucetCopy.visible, icon: faucetCopy.visible },
];

export function Faucet() {
  const faucet = useFaucet();
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[1120px] flex-1 flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground">{faucetCopy.title}</h1>
          <p className="text-muted-foreground">{faucetCopy.intro}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {faucet.readyCount === 0 && !faucet.loading ? (
            <span className="text-sm font-semibold text-muted-foreground">
              {faucetCopy.allClaimed}
            </span>
          ) : (
            <Button
              variant="outline"
              size="pill"
              className="shadow-tile"
              disabled={faucet.loading || faucet.claiming}
              onClick={faucet.selectReady}
            >
              {faucetCopy.selectAll(faucet.readyCount)}
            </Button>
          )}
          <Segmented
            label={faucetCopy.mode}
            value={faucet.mode}
            options={MODES}
            onChange={faucet.setMode}
          />
        </div>
      </header>
      <p key={faucet.mode} className="-mt-2 motion-swap text-sm text-muted-foreground">
        {faucet.mode === "hidden" ? faucetCopy.hiddenHelp : faucetCopy.visibleHelp}
      </p>
      {faucet.fee !== "hidden" && faucet.fee !== "loading" && (
        <FeePanel
          fee={faucet.fee}
          amount={faucet.feeAmount}
          working={faucet.toppingUp}
          onTopUp={faucet.topUp}
        />
      )}
      <ul
        aria-label={faucetCopy.tokens}
        className="relative -mx-1 grid min-h-0 flex-1 [scrollbar-width:thin] auto-rows-max grid-cols-1 gap-4 overflow-y-auto overscroll-contain px-1 pt-1 pb-28 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {faucet.rows.map((row) => (
          <TokenCard
            key={row.token.key}
            row={row}
            mode={faucet.mode}
            locked={faucet.claiming}
            onToggle={() => faucet.toggle(row.token)}
          />
        ))}
      </ul>
      {faucet.bar && (
        <ClaimBar
          bar={faucet.bar}
          claiming={faucet.claiming}
          claimLabel={faucet.claimLabel}
          onPress={faucet.press}
          onClear={faucet.clearSelection}
        />
      )}
      <ConnectWalletDialog
        open={faucet.connectOpen}
        onOpenChange={faucet.setConnectOpen}
        wallets={faucet.wallet.wallets}
        connecting={faucet.wallet.connecting}
        onConnect={faucet.wallet.connect}
      />
    </div>
  );
}
