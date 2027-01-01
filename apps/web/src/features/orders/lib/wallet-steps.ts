import { tintPricesAbi, bscTestnetDeployment } from "@tintswap/contracts";
import type { Hash, Hex } from "viem";
import type { Config } from "wagmi";
import { estimateFeesPerGas, readContract, waitForTransactionReceipt } from "wagmi/actions";
import type { ActionStep } from "@/hooks/use-action";

export async function networkFees(config: Config) {
  const { maxFeePerGas, maxPriorityFeePerGas } = await estimateFeesPerGas(config);
  return { maxFeePerGas, maxPriorityFeePerGas };
}

export async function landed(config: Config, report: (step: ActionStep) => void, hash: Hash) {
  report("sending");
  const receipt = await waitForTransactionReceipt(config, { hash });
  if (receipt.status !== "success") throw new Error(`${hash} did not go through.`);
  return receipt;
}

export async function updateFee(config: Config, updates: readonly Hex[]): Promise<bigint> {
  if (updates.length === 0) return 0n;
  return readContract(config, {
    address: bscTestnetDeployment.prices,
    abi: tintPricesAbi,
    functionName: "pythUpdateFee",
    args: [updates],
  });
}
