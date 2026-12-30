"use client";

import { CURRENCY_SYMBOLS } from "@/config/currency";
import { useHiddenBalances } from "@/hooks/use-hidden-balances";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { usePublicBalances } from "@/hooks/use-public-balances";
import { type HiddenPart, type Holdings, buildHoldings } from "../lib/holdings";

export interface RevealControl {
  reveal: () => void;
  revealing: boolean;
}

export type PortfolioHoldings =
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "ready"; holdings: Holdings; symbol: string; sealed: RevealControl | null };

const NOTHING: ReadonlyMap<string, bigint> = new Map();

export function useHoldings(): PortfolioHoldings {
  const visible = usePublicBalances();
  const hidden = useHiddenBalances();
  const prices = useLivePrices();
  const { currency } = useLocalCurrency();

  if (visible.status === "failed" || hidden.status === "failed" || prices.status === "failed") {
    const retries = [visible, hidden, prices].flatMap((state) =>
      state.status === "failed" ? [state.retry] : []
    );
    return { status: "failed", retry: () => retries.forEach((retry) => retry()) };
  }
  if (
    prices.status !== "ready" ||
    visible.status === "none" ||
    visible.status === "loading" ||
    hidden.status === "none" ||
    hidden.status === "loading"
  ) {
    return { status: "loading" };
  }
  const part: HiddenPart =
    hidden.status === "sealed" ? { status: "sealed", held: hidden.held } : hidden;
  const holdings = buildHoldings({
    visible: visible.status === "ready" ? visible.amounts : NOTHING,
    hidden: part,
    prices: prices.prices,
    currency,
  });
  return {
    status: "ready",
    holdings,
    symbol: CURRENCY_SYMBOLS[currency],
    sealed:
      hidden.status === "sealed" && holdings.sealedCount > 0
        ? { reveal: hidden.reveal, revealing: hidden.revealing }
        : null,
  };
}
