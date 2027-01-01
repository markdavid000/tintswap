"use client";

import { WalletCheckingLabel } from "@/components/shared/wallet-checking";
import { useId } from "react";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { Button, ButtonLink } from "@/components/ui/button";
import { InfoTip } from "@/components/shared/info-tip";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import { proofsCopy } from "../copy";
import type { ProofButton } from "../hooks/use-proofs-page";

const ACTIVE: ReadonlySet<ProofButton["kind"]> = new Set([
  "connect",
  "switch",
  "check-failed",
  "go",
]);

function buttonText(button: ProofButton) {
  switch (button.kind) {
    case "enter-amount":
      return proofsCopy.button.enterAmount;
    case "too-much":
      return proofsCopy.button.tooMuch;
    case "checking-wallet":
      return <WalletCheckingLabel />;
    case "connect":
      return proofsCopy.button.connect;
    case "switch":
      return proofsCopy.button.switchNetwork;
    case "checking":
      return proofsCopy.button.checking;
    case "check-failed":
      return proofsCopy.button.checkFailed;
    case "no-balance":
      return proofsCopy.button.noBalance(button.token.symbol);
    case "go":
      return proofsCopy.button.prove;
  }
}

interface ProofFormProps {
  token: AppToken;
  text: string;
  button: ProofButton;
  working: boolean;
  workingLabel: string;
  onType: (text: string) => void;
  onPickToken: () => void;
  onPress: () => void;
}

export function ProofForm(props: ProofFormProps) {
  const { token, text, button, working, workingLabel } = props;
  const amountId = useId();

  return (
    <section
      aria-label={proofsCopy.formLabel}
      className="flex flex-col gap-2 rounded-[24px] bg-surface p-2 shadow-card"
    >
      <div className="flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-4 transition-colors focus-within:border-foreground/15">
        <div className="-my-1 flex items-center justify-between gap-2">
          <label htmlFor={amountId} className="text-sm font-semibold text-muted-foreground">
            {proofsCopy.amountLabel}
          </label>
          <InfoTip label={proofsCopy.about} className="-mr-2">
            <span className="flex flex-col gap-2">
              <span>{proofsCopy.promise}</span>
              <span>{proofsCopy.steps}</span>
            </span>
          </InfoTip>
        </div>
        <div className="flex items-center gap-3">
          <input
            id={amountId}
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="0"
            value={text}
            onChange={(event) => props.onType(event.target.value.replace(",", "."))}
            aria-label={proofsCopy.amountField}
            className="min-w-0 flex-1 bg-transparent text-4xl font-normal outline-none placeholder:text-faint-foreground"
          />
          <button
            type="button"
            onClick={props.onPickToken}
            aria-label={proofsCopy.pickToken}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface pr-3 pl-1 font-semibold shadow-panel transition-colors hover:bg-surface-2"
          >
            <ChainTokenIcon token={token} />
            <span className="text-lg">{token.symbol}</span>
            <ChevronDownIcon className="size-4" />
          </button>
        </div>
      </div>
      {button.kind === "no-balance" ? (
        <ButtonLink href="/shield" size="main">
          {buttonText(button)}
        </ButtonLink>
      ) : (
        <Button size="main" disabled={working || !ACTIVE.has(button.kind)} onClick={props.onPress}>
          {working ? workingLabel : buttonText(button)}
        </Button>
      )}
    </section>
  );
}
