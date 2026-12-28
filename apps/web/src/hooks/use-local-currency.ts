"use client";

import { CURRENCY_KEY, DEFAULT_CURRENCY, isLocalCurrency } from "@/config/currency";
import { usePreference } from "./use-preference";

export function useLocalCurrency() {
  const [currency, setCurrency] = usePreference(CURRENCY_KEY, DEFAULT_CURRENCY, isLocalCurrency);
  return { currency, setCurrency };
}
