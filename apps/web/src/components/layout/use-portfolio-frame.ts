"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { useWallet } from "@/hooks/use-wallet";

export function usePortfolioFrame() {
  const wallet = useWallet(sharedCopy.wallet);
  const [connectOpen, setConnectOpen] = useState(false);
  return { wallet, connectOpen, setConnectOpen };
}
