import { CURRENCY_TOKEN, type LocalCurrency } from "@/config/currency";
import { type AppToken, PRICE_DECIMALS, findToken, listedTokens } from "@/config/tokens";
import { type LivePrices, priceOf, usdValue } from "@/lib/price-book";

export type HiddenPart =
  | { status: "empty" }
  | { status: "sealed"; held: ReadonlySet<string> }
  | { status: "revealed"; amounts: ReadonlyMap<string, bigint> };

export interface Holding {
  token: AppToken;
  price: bigint | null;
  visible: bigint;
  hidden: bigint | null;
  sealed: boolean;
  value: bigint | null;
  share: number | null;
}

export interface Holdings {
  held: Holding[];
  notHeld: Holding[];
  total: bigint;
  sealedCount: number;
}

interface HoldingsInput {
  visible: ReadonlyMap<string, bigint>;
  hidden: HiddenPart;
  prices: LivePrices;
  currency: LocalCurrency;
}

const BPS = 10_000n;

function localPrice(token: AppToken, prices: LivePrices, currencyPrice: bigint | null) {
  const usd = priceOf(token, prices);
  if (usd === null || currencyPrice === null) return null;
  return (usd * 10n ** BigInt(PRICE_DECIMALS)) / currencyPrice;
}

function currencyPriceOf(currency: LocalCurrency, prices: LivePrices) {
  const key = CURRENCY_TOKEN[currency];
  if (key === null) return 10n ** BigInt(PRICE_DECIMALS);
  const token = findToken(key);
  return token ? priceOf(token, prices) : null;
}

function hiddenOf(token: AppToken, hidden: HiddenPart): bigint | null {
  if (hidden.status === "revealed") return hidden.amounts.get(token.key) ?? 0n;
  if (hidden.status === "sealed" && hidden.held.has(token.key)) return null;
  return 0n;
}

function byValue(a: Holding, b: Holding) {
  if (a.value === null || b.value === null) {
    if (a.value === b.value) return a.token.symbol.localeCompare(b.token.symbol);
    return a.value === null ? 1 : -1;
  }
  if (a.value === b.value) return a.token.symbol.localeCompare(b.token.symbol);
  return a.value > b.value ? -1 : 1;
}

export function buildHoldings({ visible, hidden, prices, currency }: HoldingsInput): Holdings {
  const currencyPrice = currencyPriceOf(currency, prices);
  const rows = listedTokens.map((token) => {
    const price = localPrice(token, prices, currencyPrice);
    const shown = visible.get(token.key) ?? 0n;
    const secret = hiddenOf(token, hidden);
    const known = shown + (secret ?? 0n);
    return {
      token,
      price,
      visible: shown,
      hidden: secret,
      sealed: secret === null,
      value: price === null ? null : usdValue(known, token.decimals, price),
      share: null,
    } satisfies Holding;
  });
  const held: Holding[] = rows.filter((row) => row.sealed || row.visible > 0n || row.hidden !== 0n);
  const notHeld: Holding[] = rows.filter((row) => !held.includes(row));
  const total = held.reduce((sum, row) => sum + (row.value ?? 0n), 0n);
  const shared = held.map((row) => ({
    ...row,
    share:
      row.sealed || row.value === null || total === 0n ? null : Number((row.value * BPS) / total),
  }));
  return {
    held: shared.sort(byValue),
    notHeld: notHeld.sort((a, b) => a.token.symbol.localeCompare(b.token.symbol)),
    total,
    sealedCount: held.filter((row) => row.sealed).length,
  };
}

const TENTHS_OF_PERCENT = 10;

export function formatShare(share: number): string {
  if (share === 0) return "0%";
  if (share < TENTHS_OF_PERCENT) return "<0.1%";
  const tenths = Math.round(share / TENTHS_OF_PERCENT);
  const whole = Math.floor(tenths / 10);
  const rest = tenths % 10;
  return rest === 0 ? `${whole}%` : `${whole}.${rest}%`;
}
