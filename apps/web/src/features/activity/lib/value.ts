import { CURRENCY_SYMBOLS, CURRENCY_TOKEN, type LocalCurrency } from "@/config/currency";
import { type AppToken, findToken, PRICE_DECIMALS } from "@/config/tokens";
import { formatMoney } from "@/lib/amount";
import { type LivePrices, priceOf, usdValue } from "@/lib/price-book";

export function localValue(
  amount: bigint,
  decimals: number,
  priceToken: AppToken | null,
  prices: LivePrices | null,
  currency: LocalCurrency
): string | null {
  if (!priceToken || !prices) return null;
  const usdPrice = priceOf(priceToken, prices);
  if (usdPrice === null) return null;
  const usd = usdValue(amount, decimals, usdPrice);
  const currencyToken = findToken(CURRENCY_TOKEN[currency]);
  if (!currencyToken) return formatMoney(usd, PRICE_DECIMALS, CURRENCY_SYMBOLS[currency]);
  const currencyPrice = priceOf(currencyToken, prices);
  if (!currencyPrice) return null;
  const local = (usd * 10n ** BigInt(PRICE_DECIMALS)) / currencyPrice;
  return formatMoney(local, PRICE_DECIMALS, CURRENCY_SYMBOLS[currency]);
}
