"use client";

import { bscTestnetDeployment } from "@tintswap/contracts";
import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import { type BalanceCodes, useBalanceCodes } from "@/hooks/use-balance-codes";
import { useWallet, type WalletState } from "@/hooks/use-wallet";
import { isAmountInput, parseAmount } from "@/lib/amount";
import { MAX_THRESHOLD } from "../lib/proof";
import { useCopyLink } from "./use-copy-link";
import { useCreateProof } from "./use-create-proof";
import { useMyProofs } from "./use-my-proofs";
import { useProof } from "./use-proof";

export type ProofButton =
  | { kind: "enter-amount" }
  | { kind: "too-much" }
  | { kind: "checking-wallet" }
  | { kind: "connect" }
  | { kind: "switch" }
  | { kind: "checking" }
  | { kind: "check-failed"; retry: () => void }
  | { kind: "no-balance"; token: AppToken }
  | { kind: "go"; token: AppToken; threshold: bigint };

function chooseProofButton(input: {
  token: AppToken;
  amount: bigint | null;
  wallet: WalletState;
  codes: BalanceCodes;
}): ProofButton {
  const { token, amount, wallet, codes } = input;
  if (amount === null || amount === 0n) return { kind: "enter-amount" };
  if (amount > MAX_THRESHOLD) return { kind: "too-much" };
  if (wallet.status === "loading") return { kind: "checking-wallet" };
  if (wallet.status === "disconnected") return { kind: "connect" };
  if (wallet.status === "wrong-network") return { kind: "switch" };
  if (codes.status === "failed") return { kind: "check-failed", retry: codes.retry };
  if (codes.status !== "ready") return { kind: "checking" };
  if (!codes.held.some((entry) => entry.token.key === token.key)) {
    return { kind: "no-balance", token };
  }
  return { kind: "go", token, threshold: amount };
}

const DEFAULT_TOKEN = "USDT";

export type ProofsTab = "create" | "mine";

export function useProofsPage() {
  const [tokenKey, setTokenKey] = useState(DEFAULT_TOKEN);
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [latestId, setLatestId] = useState<bigint | null>(null);
  const [tab, setTab] = useState<ProofsTab>("create");
  const wallet = useWallet(sharedCopy.wallet);
  const account = wallet.state.status === "connected" ? wallet.state.address : null;
  const codes = useBalanceCodes(account);
  const token = findToken(tokenKey) ?? findToken(DEFAULT_TOKEN);
  if (!token) throw new Error("The default token is missing.");
  const create = useCreateProof(({ proofId }) => {
    setLatestId(proofId);
    setText("");
  });
  const latest = useProof(latestId);
  const mine = useMyProofs(account);
  const links = useCopyLink();
  const amount = parseAmount(text, token.decimals);
  const button = chooseProofButton({ token, amount, wallet: wallet.state, codes });

  function press() {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "check-failed") button.retry();
    else if (button.kind === "go")
      create.start({ token: button.token, threshold: button.threshold });
  }

  return {
    available: bscTestnetDeployment.proofs !== null,
    wallet,
    tab,
    setTab,
    startAnother: () => setLatestId(null),
    token,
    text,
    type: (next: string) => {
      if (isAmountInput(next)) setText(next);
    },
    picking,
    setPicking,
    pick: (next: AppToken) => {
      setTokenKey(next.key);
      setPicking(false);
    },
    connectOpen,
    setConnectOpen,
    button,
    press,
    working: create.working,
    workingLabel: create.label,
    latest,
    mine,
    links,
  };
}
