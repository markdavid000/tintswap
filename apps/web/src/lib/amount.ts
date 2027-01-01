const AMOUNT_PATTERN = /^\d*(\.\d*)?$/;

export function isAmountInput(text: string): boolean {
  return AMOUNT_PATTERN.test(text);
}

export function parseAmount(text: string, decimals: number): bigint | null {
  if (!isAmountInput(text) || text === "" || text === ".") return null;
  const [whole = "", fraction = ""] = text.split(".");
  if (fraction.length > decimals) return null;
  return BigInt((whole || "0") + fraction.padEnd(decimals, "0"));
}

export function formatAmount(value: bigint, decimals: number, maxFraction = 6): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = absolute / base;
  const shown = Math.min(maxFraction, decimals);
  const fraction = ((absolute % base) * 10n ** BigInt(shown)) / base;
  const fractionText = shown > 0 ? fraction.toString().padStart(shown, "0").replace(/0+$/, "") : "";
  const wholeText = whole.toLocaleString("en-US");
  const text = fractionText ? `${wholeText}.${fractionText}` : wholeText;
  return negative ? `-${text}` : text;
}

export function formatMoney(value: bigint, decimals: number, symbol: string): string {
  const cents = (value * 100n) / 10n ** BigInt(decimals);
  const whole = cents / 100n;
  const rest = (cents % 100n).toString().padStart(2, "0");
  return `${symbol}${whole.toLocaleString("en-US")}.${rest}`;
}

const COMPACT_UNITS: readonly (readonly [string, number])[] = [
  ["T", 12],
  ["B", 9],
  ["M", 6],
  ["K", 3],
];

function roundScaled(value: bigint, decimals: number, keep: number): bigint {
  if (keep >= decimals) return value * 10n ** BigInt(keep - decimals);
  const divisor = 10n ** BigInt(decimals - keep);
  return (value + divisor / 2n) / divisor;
}

function showScaled(scaled: bigint, keep: number): string {
  const base = 10n ** BigInt(keep);
  const whole = (scaled / base).toLocaleString("en-US");
  const fraction = (scaled % base).toString().padStart(keep, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

function compactPositive(value: bigint, decimals: number): string {
  if (value === 0n) return "0";
  for (const [suffix, power] of COMPACT_UNITS) {
    const scaled = roundScaled(value, decimals + power, 2);
    if (scaled >= 100n) return `${showScaled(scaled, 2)}${suffix}`;
  }
  const cents = roundScaled(value, decimals, 2);
  if (cents >= 100n) return showScaled(cents, 2);
  const zeros = decimals - value.toString().length;
  const keep = zeros + 3;
  return showScaled(roundScaled(value, decimals, keep), keep);
}

export function formatCompact(amount: bigint, decimals: number): string {
  const negative = amount < 0n;
  const text = compactPositive(negative ? -amount : amount, decimals);
  return negative ? `-${text}` : text;
}

const COMPACT_STEP = 1000n;

export function formatCompactMoney(value: bigint, decimals: number, symbol: string): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const tiny = absolute > 0n && absolute * 100n < base;
  const large = absolute >= base * COMPACT_STEP;
  const text =
    tiny || large
      ? `${symbol}${formatCompact(absolute, decimals)}`
      : formatMoney(absolute, decimals, symbol);
  return negative ? `-${text}` : text;
}
