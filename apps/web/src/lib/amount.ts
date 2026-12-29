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
