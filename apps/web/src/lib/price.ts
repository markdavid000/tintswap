import { PRICE_DECIMALS } from "@/config/tokens";

const MAX_CONFIDENCE_RATIO = 100n;

function scale(value: bigint, exponent: number): bigint {
  const shift = exponent + PRICE_DECIMALS;
  return shift >= 0 ? value * 10n ** BigInt(shift) : value / 10n ** BigInt(-shift);
}

export function toPriceUnits(value: bigint, exponent: number): bigint | null {
  if (value <= 0n) return null;
  const scaled = scale(value, exponent);
  return scaled > 0n ? scaled : null;
}

export function toConfidenceUnits(confidence: bigint, exponent: number): bigint | null {
  return confidence < 0n ? null : scale(confidence, exponent);
}

export function isConfident(value: bigint, confidence: bigint): boolean {
  return value > 0n && confidence <= value / MAX_CONFIDENCE_RATIO;
}
