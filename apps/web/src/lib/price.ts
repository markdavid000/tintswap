import { PRICE_DECIMALS } from "@/config/tokens";

const MAX_CONFIDENCE_RATIO = 100n;

export function toPriceUnits(value: bigint, exponent: number): bigint | null {
  if (value <= 0n) return null;
  const shift = exponent + PRICE_DECIMALS;
  const scaled = shift >= 0 ? value * 10n ** BigInt(shift) : value / 10n ** BigInt(-shift);
  return scaled > 0n ? scaled : null;
}

export function isConfident(value: bigint, confidence: bigint): boolean {
  return value > 0n && confidence <= value / MAX_CONFIDENCE_RATIO;
}
