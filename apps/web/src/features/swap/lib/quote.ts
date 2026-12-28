const BPS = 10_000n;

export function quoteOut(amountIn: bigint, priceIn: bigint, priceOut: bigint, feeBps: bigint) {
  return (amountIn * priceIn * (BPS - feeBps)) / (priceOut * BPS);
}

export function quoteIn(amountOut: bigint, priceIn: bigint, priceOut: bigint, feeBps: bigint) {
  const numerator = amountOut * priceOut * BPS;
  const denominator = priceIn * (BPS - feeBps);
  return (numerator + denominator - 1n) / denominator;
}

export function minimumOut(quote: bigint, slippageBps: bigint) {
  return (quote * (BPS - slippageBps)) / BPS;
}

export function usdValue(amount: bigint, decimals: number, price: bigint) {
  return (amount * price) / 10n ** BigInt(decimals);
}

export function unitRate(priceIn: bigint, priceOut: bigint, decimals: number) {
  return (10n ** BigInt(decimals) * priceIn) / priceOut;
}
