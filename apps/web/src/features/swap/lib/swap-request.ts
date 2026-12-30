import type { Address } from "viem";

interface SwapIntent {
  sell: Address;
  buy: Address;
  amount: bigint;
  minimum: bigint;
  deadline: bigint;
}

export interface SwapRequestPlan {
  tokenA: Address;
  tokenB: Address;
  deadline: bigint;
  values: readonly [amountA: bigint, amountB: bigint, minOutA: bigint, minOutB: bigint];
}

export function buildSwapRequest({
  sell,
  buy,
  amount,
  minimum,
  deadline,
}: SwapIntent): SwapRequestPlan {
  const sellValue = BigInt(sell);
  const buyValue = BigInt(buy);
  if (sellValue === buyValue) throw new Error("A token cannot be swapped for itself.");
  return sellValue < buyValue
    ? { tokenA: sell, tokenB: buy, deadline, values: [amount, 0n, 0n, minimum] }
    : { tokenA: buy, tokenB: sell, deadline, values: [0n, amount, minimum, 0n] };
}
