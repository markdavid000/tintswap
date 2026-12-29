"use client";

import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TradeCard } from "@/components/shared/trade-card";
import { Button } from "@/components/ui/button";
import { faucetCopy } from "../copy";
import { useFaucet, type FaucetButton, type FaucetMode } from "../hooks/use-faucet";
import { FaucetRow } from "./faucet-row";
import { FeePanel } from "./fee-panel";

const MODES: readonly { value: FaucetMode; label: string; icon: string }[] = [
  { value: "hidden", label: faucetCopy.hidden, icon: faucetCopy.hidden },
  { value: "visible", label: faucetCopy.visible, icon: faucetCopy.visible },
];

function buttonText(button: FaucetButton, claiming: boolean, claimLabel: string) {
  if (claiming) return claimLabel;
  switch (button.kind) {
    case "connect":
      return faucetCopy.button.connect;
    case "switch":
      return faucetCopy.button.switchNetwork;
    case "loading":
      return faucetCopy.button.loading;
    case "claim-all":
      return faucetCopy.button.claimAll(button.count);
    case "all-claimed":
      return faucetCopy.button.allClaimed;
  }
}

export function FaucetCard() {
  const faucet = useFaucet();
  const active =
    !faucet.claiming &&
    (faucet.button.kind === "connect" ||
      faucet.button.kind === "switch" ||
      faucet.button.kind === "claim-all");
  return (
    <TradeCard
      title={faucetCopy.title}
      className="min-h-0 max-w-[560px] flex-1"
      bodyClassName="min-h-0 flex-1 gap-3 p-3"
    >
      <div className="flex flex-col gap-3 rounded-[20px] bg-surface-2 p-4 shadow-tile">
        <p className="text-sm text-muted-foreground">{faucetCopy.intro}</p>
        <Segmented
          label={faucetCopy.mode}
          value={faucet.mode}
          options={MODES}
          onChange={faucet.setMode}
          className="self-start"
        />
        <p key={faucet.mode} className="motion-swap text-sm text-muted-foreground">
          {faucet.mode === "hidden" ? faucetCopy.hiddenHelp : faucetCopy.visibleHelp}
        </p>
      </div>
      <Button size="main" className="shadow-tile" disabled={!active} onClick={faucet.press}>
        {buttonText(faucet.button, faucet.claiming, faucet.claimLabel)}
      </Button>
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
        className="relative -mx-1 flex min-h-40 flex-1 [scrollbar-width:thin] flex-col gap-2 overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,transparent,black_12px,black_calc(100%-20px),transparent)] px-1 py-2"
      >
        {faucet.rows.map((row) => (
          <FaucetRow
            key={row.token.key}
            row={row}
            mode={faucet.mode}
            disabled={faucet.claiming}
            onClaim={() => faucet.claimOne(row.token)}
          />
        ))}
      </ul>
      <ConnectWalletDialog
        open={faucet.connectOpen}
        onOpenChange={faucet.setConnectOpen}
        wallets={faucet.wallet.wallets}
        connecting={faucet.wallet.connecting}
        onConnect={faucet.wallet.connect}
      />
    </TradeCard>
  );
}
