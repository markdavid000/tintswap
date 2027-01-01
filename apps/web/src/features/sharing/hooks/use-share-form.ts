"use client";

import { useState } from "react";
import { getAddress, isAddress, isAddressEqual } from "viem";
import type { WalletState } from "@/hooks/use-wallet";
import type { ShareDuration } from "../lib/durations";
import { useGrantAccess } from "./use-grant-access";
import { useSharedList } from "./use-shared-list";

export type ShareButton =
  "enter-address" | "bad-address" | "checking-wallet" | "connect" | "switch" | "self" | "share";

function chooseShareButton(to: string, wallet: WalletState): ShareButton {
  if (to === "") return "enter-address";
  if (!isAddress(to, { strict: false })) return "bad-address";
  if (wallet.status === "loading") return "checking-wallet";
  if (wallet.status === "disconnected") return "connect";
  if (wallet.status === "wrong-network") return "switch";
  if (isAddressEqual(wallet.address, to)) return "self";
  return "share";
}

export function useShareForm(wallet: WalletState) {
  const [to, setTo] = useState("");
  const [duration, setDuration] = useState<ShareDuration>("month");
  const [confirming, setConfirming] = useState(false);
  const owner = wallet.status === "connected" ? wallet.address : null;
  const shared = useSharedList(owner);
  const grant = useGrantAccess((delegate) => {
    shared.add(delegate);
    setTo("");
  });
  const recipient = to.trim();
  const button = chooseShareButton(recipient, wallet);

  return {
    owner,
    to,
    setTo,
    duration,
    setDuration,
    recipient: isAddress(recipient, { strict: false }) ? getAddress(recipient) : null,
    button,
    shared,
    working: grant.working,
    workingLabel: grant.label,
    confirming,
    setConfirming,
    review: () => {
      if (button === "share") setConfirming(true);
    },
    share: () => {
      setConfirming(false);
      if (button === "share") grant.start({ delegate: getAddress(recipient), duration });
    },
  };
}
