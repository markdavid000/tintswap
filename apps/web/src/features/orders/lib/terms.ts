import type { Address } from "viem";

export const PRICE_DECIMALS = 12;
const PRICE_UNIT = 10n ** BigInt(PRICE_DECIMALS);
const SHOWN_DIGITS = 6;

export interface HiddenPair {
  tokenA: Address;
  tokenB: Address;
  sellsA: boolean;
}

export function hiddenPair(sell: Address, buy: Address): HiddenPair {
  const sellValue = BigInt(sell);
  const buyValue = BigInt(buy);
  if (sellValue === buyValue) throw new Error("A token cannot be traded for itself.");
  return sellValue < buyValue
    ? { tokenA: sell, tokenB: buy, sellsA: true }
    : { tokenA: buy, tokenB: sell, sellsA: false };
}

export function sideAmounts(sellsA: boolean, amount: bigint): readonly [bigint, bigint] {
  return sellsA ? [amount, 0n] : [0n, amount];
}

export function pairPrice(basePrice: bigint, quotePrice: bigint): bigint {
  return (basePrice * PRICE_UNIT) / quotePrice;
}

export function invertPrice(price: bigint): bigint {
  return price === 0n ? 0n : (PRICE_UNIT * PRICE_UNIT) / price;
}

export function shiftPrice(price: bigint, percent: number): bigint {
  return (price * BigInt(100 + percent)) / 100n;
}

export function limitForPair(sellsA: boolean, rate: bigint): bigint {
  return sellsA ? rate : invertPrice(rate);
}

export function rateFromLimit(sellsA: boolean, limit: bigint): bigint {
  return sellsA ? limit : invertPrice(limit);
}

export function expectedOut(input: {
  amount: bigint;
  rate: bigint;
  sellDecimals: number;
  buyDecimals: number;
}): bigint {
  const { amount, rate, sellDecimals, buyDecimals } = input;
  return (amount * rate * 10n ** BigInt(buyDecimals)) / (10n ** BigInt(sellDecimals) * PRICE_UNIT);
}

function significant(price: bigint): { integer: string; fraction: string } {
  const text = price.toString().padStart(PRICE_DECIMALS + 1, "0");
  const integer = text.slice(0, -PRICE_DECIMALS);
  const fraction = text.slice(-PRICE_DECIMALS);
  if (BigInt(integer) > 0n) {
    const room = Math.max(2, SHOWN_DIGITS - integer.length);
    return { integer, fraction: fraction.slice(0, room).replace(/0+$/, "") };
  }
  const lead = fraction.search(/[1-9]/);
  if (lead < 0) return { integer, fraction: "" };
  return { integer, fraction: fraction.slice(0, lead + SHOWN_DIGITS).replace(/0+$/, "") };
}

export function priceText(price: bigint): string {
  const { integer, fraction } = significant(price);
  return fraction ? `${integer}.${fraction}` : integer;
}

export function formatPrice(price: bigint): string {
  const { integer, fraction } = significant(price);
  const grouped = BigInt(integer).toLocaleString("en-US");
  return fraction ? `${grouped}.${fraction}` : grouped;
}
