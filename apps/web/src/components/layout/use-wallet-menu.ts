"use client";

import { useRef, useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";
import { notify } from "@/lib/notify";
import { layoutCopy } from "./copy";

export type WalletView = "home" | "settings" | "receive" | "forget";

export function useWalletMenu() {
  const wallet = useWallet(sharedCopy.wallet);
  const [connectOpen, setConnectOpen] = useState(false);
  const [accountOpen, setAccountOpenState] = useState(false);
  const [view, setView] = useState<WalletView>("home");

  const [powerOpen, setPowerOpen] = useState(false);
  const powerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function setAccountOpen(open: boolean) {
    setAccountOpenState(open);
    if (!open) {
      setView("home");
      setPowerOpen(false);
    }
  }

  function holdPower() {
    if (powerTimer.current) clearTimeout(powerTimer.current);
    setPowerOpen(true);
  }

  function releasePower() {
    if (powerTimer.current) clearTimeout(powerTimer.current);
    powerTimer.current = setTimeout(() => setPowerOpen(false), 160);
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

  function forgetGuest() {
    setAccountOpen(false);
    wallet.forgetGuest();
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
    power: { open: powerOpen, setOpen: setPowerOpen, hold: holdPower, release: releasePower },
    switchWallet,
    disconnect,
    forgetGuest,
    copyAddress,
  };
}
