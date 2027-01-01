import { type Address, type Hex, encodeAbiParameters } from "viem";
import type { OrderSide } from "../types";

export const PRICE_UNIT_DECIMALS = 8;
const PRICE_UNIT = 10n ** BigInt(PRICE_UNIT_DECIMALS);

const ORDER_TERMS = [
  {
    type: "tuple",
    components: [
      { name: "limitPrice", type: "bytes32" },
      { name: "tokenOut", type: "address" },
      { name: "expiresAt", type: "uint64" },
      { name: "side", type: "uint8" },
      { name: "proof", type: "bytes" },
    ],
  },
] as const;

const PLAN_TERMS = [
  {
    type: "tuple",
    components: [
      { name: "tokenOut", type: "address" },
      { name: "interval", type: "uint64" },
      { name: "endsAt", type: "uint64" },
      { name: "amountPerRun", type: "bytes32" },
      { name: "proof", type: "bytes" },
    ],
  },
] as const;

const SIDE_CODE: Record<OrderSide, number> = { sell: 0, buy: 1 };

export function sideFromCode(code: number): OrderSide {
  return code === SIDE_CODE.buy ? "buy" : "sell";
}

export function encodeOrderTerms(terms: {
  limitPrice: Hex;
  tokenOut: Address;
  expiresAt: bigint;
  side: OrderSide;
  proof: Hex;
}): Hex {
  return encodeAbiParameters(ORDER_TERMS, [{ ...terms, side: SIDE_CODE[terms.side] }]);
}

export function encodePlanTerms(terms: {
  tokenOut: Address;
  interval: bigint;
  endsAt: bigint;
  amountPerRun: Hex;
  proof: Hex;
}): Hex {
  return encodeAbiParameters(PLAN_TERMS, [terms]);
}

export function pairPrice(basePrice: bigint, quotePrice: bigint): bigint {
  return (basePrice * PRICE_UNIT) / quotePrice;
}

export function shiftPrice(price: bigint, percent: number): bigint {
  return (price * BigInt(100 + percent)) / 100n;
}

export function expectedOut(input: {
  amount: bigint;
  limitPrice: bigint;
  side: OrderSide;
  sellDecimals: number;
  buyDecimals: number;
}): bigint {
  const { amount, limitPrice, side, sellDecimals, buyDecimals } = input;
  if (limitPrice === 0n) return 0n;
  const scaled = amount * 10n ** BigInt(buyDecimals);
  const base = 10n ** BigInt(sellDecimals);
  return side === "sell"
    ? (scaled * limitPrice) / (base * PRICE_UNIT)
    : (scaled * PRICE_UNIT) / (base * limitPrice);
}

export function formatPrice(price: bigint): string {
  const whole = price >= PRICE_UNIT;
  const shown = whole ? 2 : PRICE_UNIT_DECIMALS;
  const base = 10n ** BigInt(PRICE_UNIT_DECIMALS - shown);
  const rounded = price / base;
  const text = rounded.toString().padStart(shown + 1, "0");
  const integer = BigInt(text.slice(0, -shown)).toLocaleString("en-US");
  const fraction = text.slice(-shown).replace(/0+$/, "");
  return fraction ? `${integer}.${fraction}` : integer;
}
