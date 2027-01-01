"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";
import { GUEST_CONNECTOR_ID } from "@/lib/guest-connector";

export function useStartPage() {
  const wallet = useWallet(sharedCopy.wallet);
  const [connectOpen, setConnectOpen] = useState(false);
  return {
    wallet,
    connectOpen,
    setConnectOpen,
    tryGuest: () => wallet.connect(GUEST_CONNECTOR_ID),
  };
}
