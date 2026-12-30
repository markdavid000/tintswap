"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";

export type SharingTab = "give" | "received";

export function useSharingPage() {
  const wallet = useWallet(sharedCopy.wallet);
  const [tab, setTab] = useState<SharingTab>("give");
  const [connectOpen, setConnectOpen] = useState(false);
  return { wallet, tab, setTab, connectOpen, setConnectOpen };
}
