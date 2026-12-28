"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";
import { notify } from "@/lib/notify";
import { layoutCopy } from "./copy";

export function useWalletMenu() {
  const wallet = useWallet(sharedCopy.wallet);
  const [connectOpen, setConnectOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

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
    copyAddress,
  };
}
