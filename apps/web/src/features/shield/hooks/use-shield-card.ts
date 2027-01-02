"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import { type HiddenBalance, useHiddenBalance } from "@/hooks/use-hidden-balance";
import { NATIVE_KEY, type PublicBalance, usePublicBalance } from "@/hooks/use-public-balance";
import { useWallet } from "@/hooks/use-wallet";
import type { ConfirmMode } from "@/hooks/use-wallet-batch";
import { formatAmount, isAmountInput, parseAmount } from "@/lib/amount";
import { notify } from "@/lib/notify";
import { type ShieldMode, shieldDoneLabel, useShieldActions } from "./use-shield";

const BNB_FEE_RESERVE = 2_000n;

export type ShieldButton =
  | { kind: "select-token" }
  | { kind: "get-tokens"; token: AppToken }
  | { kind: "nothing-hidden"; token: AppToken }
  | { kind: "enter-amount" }
  | { kind: "checking-wallet" }
  | { kind: "connect" }
  | { kind: "switch" }
  | { kind: "reveal"; revealing: boolean }
  | { kind: "checking-balance" }
  | { kind: "balance-failed" }
  | { kind: "not-enough"; token: AppToken }
  | { kind: "keep-fee" }
  | { kind: "go"; mode: ShieldMode; token: AppToken };

export type ShieldBalance =
  | { status: "none" }
  | { status: "loading" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "ready"; amount: bigint }
  | { status: "failed"; retry: () => void };

function fromPublic(balance: PublicBalance): ShieldBalance {
  return balance;
}

function fromHidden(balance: HiddenBalance): ShieldBalance {
  return balance.status === "revealed" ? { status: "ready", amount: balance.amount } : balance;
}

function spendable(mode: ShieldMode, token: AppToken, amount: bigint): bigint {
  if (mode === "shield" && token.key === NATIVE_KEY) {
    return amount > BNB_FEE_RESERVE ? amount - BNB_FEE_RESERVE : 0n;
  }
  return amount;
}

function chooseShieldButton(input: {
  mode: ShieldMode;
  token: AppToken | null;
  amount: bigint | null;
  wallet: "loading" | "disconnected" | "wrong-network" | "connected";
  balance: ShieldBalance;
}): ShieldButton {
  const { mode, token, amount, wallet, balance } = input;
  if (!token) return { kind: "select-token" };
  if (balance.status === "ready" && balance.amount === 0n) {
    return mode === "shield" ? { kind: "get-tokens", token } : { kind: "nothing-hidden", token };
  }
  if (amount === null || amount === 0n) return { kind: "enter-amount" };
  if (wallet === "loading") return { kind: "checking-wallet" };
  if (wallet === "disconnected") return { kind: "connect" };
  if (wallet === "wrong-network") return { kind: "switch" };
  if (balance.status === "sealed") return { kind: "reveal", revealing: balance.revealing };
  if (balance.status === "loading" || balance.status === "none") {
    return { kind: "checking-balance" };
  }
  if (balance.status === "failed") return { kind: "balance-failed" };
  if (amount > balance.amount) return { kind: "not-enough", token };
  if (amount > spendable(mode, token, balance.amount)) return { kind: "keep-fee" };
  return { kind: "go", mode, token };
}

export function useShieldCard() {
  const [mode, setMode] = useState<ShieldMode>("shield");
  const [tokenKey, setTokenKey] = useState<string>("USDT");
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const wallet = useWallet(sharedCopy.wallet);
  const token = findToken(tokenKey);
  const visible = usePublicBalance(token);
  const hidden = useHiddenBalance(token);
  const balance = mode === "shield" ? fromPublic(visible) : fromHidden(hidden);
  const actions = useShieldActions(token, mode, (outcome) => {
    setText("");
    notify.success(shieldDoneLabel(outcome), { id: "shield" });
  });
  const amount = token ? parseAmount(text, token.decimals) : null;
  const button = chooseShieldButton({
    mode,
    token,
    amount,
    wallet: wallet.state.status,
    balance,
  });

  function type(next: string) {
    if (isAmountInput(next)) setText(next);
  }

  function fillShare(percent: number) {
    if (balance.status !== "ready" || !token) return;
    const share = (spendable(mode, token, balance.amount) * BigInt(percent)) / 100n;
    setText(formatAmount(share, token.decimals, token.decimals).replaceAll(",", ""));
  }

  function switchMode(next: ShieldMode) {
    setMode(next);
    setText("");
  }

  function pick(next: AppToken) {
    setTokenKey(next.key);
    setText("");
    setPicking(false);
  }

  function press(mode: ConfirmMode = "auto") {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "reveal" && balance.status === "sealed") balance.reveal();
    else if (button.kind === "balance-failed" && balance.status === "failed") balance.retry();
    else if (button.kind === "go" && amount !== null) {
      actions.action.start({ mode: button.mode, token: button.token, amount }, mode);
    }
  }

  return {
    mode,
    switchMode,
    token,
    text,
    type,
    amount,
    balance,
    fillShare,
    button,
    press,
    picking,
    setPicking,
    pick,
    connectOpen,
    setConnectOpen,
    wallet,
    working: actions.action.working,
    pressSteps: actions.offerSteps && button.kind === "go" ? () => press("steps") : null,
    workingLabel: actions.action.label,
    pending: actions.pending,
    finishPending: actions.finishPending,
  };
}
