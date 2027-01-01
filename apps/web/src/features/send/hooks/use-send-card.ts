"use client";

import { useState } from "react";
import { type Address, getAddress, isAddress, isAddressEqual } from "viem";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import { type HiddenBalance, useHiddenBalance } from "@/hooks/use-hidden-balance";
import { useWallet } from "@/hooks/use-wallet";
import { formatAmount, isAmountInput, parseAmount } from "@/lib/amount";
import { notify } from "@/lib/notify";
import { sendDoneLabel, useSend } from "./use-send";

export type SendButton =
  | { kind: "select-token" }
  | { kind: "get-tokens"; token: AppToken }
  | { kind: "enter-amount" }
  | { kind: "enter-address" }
  | { kind: "bad-address" }
  | { kind: "checking-wallet" }
  | { kind: "connect" }
  | { kind: "switch" }
  | { kind: "self" }
  | { kind: "reveal"; revealing: boolean }
  | { kind: "checking-balance" }
  | { kind: "balance-failed" }
  | { kind: "not-enough"; token: AppToken }
  | { kind: "go"; token: AppToken };

type WalletStatus = "loading" | "disconnected" | "wrong-network" | "connected";

function chooseSendButton(input: {
  token: AppToken | null;
  amount: bigint | null;
  to: string;
  wallet: WalletStatus;
  account: Address | null;
  balance: HiddenBalance;
}): SendButton {
  const { token, amount, to, wallet, account, balance } = input;
  if (!token) return { kind: "select-token" };
  if (balance.status === "revealed" && balance.amount === 0n) return { kind: "get-tokens", token };
  if (amount === null || amount === 0n) return { kind: "enter-amount" };
  if (to === "") return { kind: "enter-address" };
  if (!isAddress(to, { strict: false })) return { kind: "bad-address" };
  if (wallet === "loading") return { kind: "checking-wallet" };
  if (wallet === "disconnected") return { kind: "connect" };
  if (wallet === "wrong-network") return { kind: "switch" };
  if (account && isAddressEqual(account, to)) return { kind: "self" };
  if (balance.status === "sealed") return { kind: "reveal", revealing: balance.revealing };
  if (balance.status === "failed") return { kind: "balance-failed" };
  if (balance.status !== "revealed") return { kind: "checking-balance" };
  if (amount > balance.amount) return { kind: "not-enough", token };
  return { kind: "go", token };
}

export function useSendCard() {
  const [tokenKey, setTokenKey] = useState("USDT");
  const [text, setText] = useState("");
  const [to, setTo] = useState("");
  const [picking, setPicking] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const wallet = useWallet(sharedCopy.wallet);
  const token = findToken(tokenKey);
  const balance = useHiddenBalance(token);
  const send = useSend(token, (outcome) => {
    setText("");
    setTo("");
    notify.success(sendDoneLabel(outcome), { id: "send" });
  });
  const amount = token ? parseAmount(text, token.decimals) : null;
  const recipient = to.trim();
  const account = "address" in wallet.state ? wallet.state.address : null;
  const button = chooseSendButton({
    token,
    amount,
    to: recipient,
    wallet: wallet.state.status,
    account,
    balance,
  });

  function type(next: string) {
    if (isAmountInput(next)) setText(next);
  }

  function fillShare(percent: number) {
    if (balance.status !== "revealed" || !token) return;
    const share = (balance.amount * BigInt(percent)) / 100n;
    setText(formatAmount(share, token.decimals, token.decimals).replaceAll(",", ""));
  }

  function pick(next: AppToken) {
    setTokenKey(next.key);
    setText("");
    setPicking(false);
  }

  function press() {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "reveal" && balance.status === "sealed") balance.reveal();
    else if (button.kind === "balance-failed" && balance.status === "failed") balance.retry();
    else if (button.kind === "go" && amount !== null) {
      send.start({ token: button.token, amount, to: getAddress(recipient) });
    }
  }

  return {
    account,
    recipient: isAddress(recipient, { strict: false }) ? getAddress(recipient) : null,
    amount,
    token,
    text,
    type,
    to,
    setTo,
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
    working: send.working,
    workingLabel: send.label,
  };
}
