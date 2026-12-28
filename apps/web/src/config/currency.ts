export type LocalCurrency = "USD" | "EUR";

export const CURRENCY_KEY = "tintswap-currency";
export const DEFAULT_CURRENCY: LocalCurrency = "USD";
export const CURRENCY_SYMBOLS: Record<LocalCurrency, string> = { USD: "$", EUR: "€" };
export const CURRENCY_TOKEN: Record<LocalCurrency, string | null> = { USD: null, EUR: "EUR" };

export function isLocalCurrency(value: string | null): value is LocalCurrency {
  return value === "USD" || value === "EUR";
}
