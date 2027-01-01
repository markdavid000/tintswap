import { CURRENCY_SYMBOLS, CURRENCY_TOKEN, type LocalCurrency } from "@/config/currency";
import { type AppToken, findToken, PRICE_DECIMALS } from "@/config/tokens";
import { formatCompactMoney, formatMoney } from "@/lib/amount";
import { type LivePrices, priceOf, usdValue } from "@/lib/price-book";

export interface LocalValue {
  short: string;
  full: string;
}

function localAmount(
  amount: bigint,
  decimals: number,
  priceToken: AppToken | null,
  prices: LivePrices | null,
  currency: LocalCurrency
): bigint | null {
  if (!priceToken || !prices) return null;
  const usdPrice = priceOf(priceToken, prices);
  if (usdPrice === null) return null;
  const usd = usdValue(amount, decimals, usdPrice);
  const currencyToken = findToken(CURRENCY_TOKEN[currency]);
  if (!currencyToken) return usd;
  const currencyPrice = priceOf(currencyToken, prices);
  if (!currencyPrice) return null;
  return (usd * 10n ** BigInt(PRICE_DECIMALS)) / currencyPrice;
}

export function localValue(
  amount: bigint,
  decimals: number,
  priceToken: AppToken | null,
  prices: LivePrices | null,
  currency: LocalCurrency
): LocalValue | null {
  const local = localAmount(amount, decimals, priceToken, prices, currency);
  if (local === null) return null;
  const symbol = CURRENCY_SYMBOLS[currency];
  return {
    short: formatCompactMoney(local, PRICE_DECIMALS, symbol),
    full: formatMoney(local, PRICE_DECIMALS, symbol),
  };
}
