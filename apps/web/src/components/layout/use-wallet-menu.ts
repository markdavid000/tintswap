"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";
import { notify } from "@/lib/notify";
import { layoutCopy } from "./copy";

export type WalletView = "home" | "settings" | "receive";

export function useWalletMenu() {
  const wallet = useWallet(sharedCopy.wallet);
  const [connectOpen, setConnectOpen] = useState(false);
  const [accountOpen, setAccountOpenState] = useState(false);
  const [view, setView] = useState<WalletView>("home");

  function setAccountOpen(open: boolean) {
    setAccountOpenState(open);
    if (!open) setView("home");
  }

  function switchWallet() {
    setAccountOpen(false);
    wallet.disconnect();
    setConnectOpen(true);
  }

  function disconnect() {
    setAccountOpen(false);
    wallet.disconnect();
  }

  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      notify.error(layoutCopy.copyFailed, { id: "address-copied" });
      return;
    }
    notify.success(layoutCopy.copied, { id: "address-copied" });
  }

  return {
    wallet,
    connectOpen,
    setConnectOpen,
    accountOpen,
    setAccountOpen,
    view,
    setView,
    switchWallet,
    disconnect,
    copyAddress,
  };
}
