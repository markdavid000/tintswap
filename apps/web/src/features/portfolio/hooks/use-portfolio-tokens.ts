"use client";

import { useState } from "react";
import { useHoldings } from "./use-holdings";

export function usePortfolioTokens() {
  const holdings = useHoldings();
  const [showNotHeld, setShowNotHeld] = useState(false);
  return {
    holdings,
    showNotHeld,
    toggleNotHeld: () => setShowNotHeld((open) => !open),
  };
}
