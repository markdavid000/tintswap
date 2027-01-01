"use client";

import type { Address } from "viem";
import type { LocalCurrency } from "@/config/currency";
import { findToken } from "@/config/tokens";
import type { LivePrices } from "@/lib/price-book";
import type { ActivityItem } from "../types";
import { localValue } from "../lib/value";
import { useCopyText } from "./use-copy-text";
import { type ReceiptFee, useReceiptFee } from "./use-receipt-fee";

const COIN_DECIMALS = 18;

export type Party = { status: "known"; address: Address } | { status: "pending" } | null;

function parties(item: ActivityItem, user: Address, fee: ReceiptFee): { from: Party; to: Party } {
  const known = (address: Address | null): Party =>
    address === null ? null : { status: "known", address };
  if (item.source === "wallet" && item.kind !== "app") {
    return item.kind === "sent"
      ? { from: known(user), to: known(item.counterparty) }
      : { from: known(item.counterparty), to: known(user) };
  }
  if (item.source === "app" && item.entry.kind === "send") {
    return { from: known(user), to: known(item.entry.to) };
  }
  if (fee.status === "ready") return { from: known(fee.from), to: known(fee.to) };
  if (fee.status === "loading") return { from: { status: "pending" }, to: { status: "pending" } };
  return { from: known(user), to: null };
}

interface DetailsOptions {
  item: ActivityItem | null;
  user: Address | null;
  prices: LivePrices | null;
  currency: LocalCurrency;
}

export function useActivityDetails({ item, user, prices, currency }: DetailsOptions) {
  const fee = useReceiptFee(item ? item.hash : null);
  const copyText = useCopyText();
  const feeValue =
    fee.status === "ready"
      ? (localValue(fee.fee, COIN_DECIMALS, findToken("BNB"), prices, currency)?.full ?? null)
      : null;
  return {
    fee,
    feeValue,
    parties: item && user ? parties(item, user, fee) : { from: null, to: null },
    copyText,
  };
}
