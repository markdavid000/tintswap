"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";
import { notify } from "@/lib/notify";
import { layoutCopy } from "./copy";

export function useWalletMenu() {
  const wallet = useWallet(sharedCopy.wallet);
  const [connectOpen, setConnectOpen] = useState(false);

  async function copyAddress(address: string) {
    await navigator.clipboard.writeText(address);
    notify.success(layoutCopy.copied, { id: "address-copied" });
  }

  return {
    wallet,
    connectOpen,
    setConnectOpen,
    copyAddress: (address: string) => void copyAddress(address),
  };
}
