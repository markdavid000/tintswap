import { bscTestnetDeployment, confidentialTokenAbi, tintPricesAbi } from "@tintswap/contracts";
import type { Address, Hash, Hex } from "viem";
import type { Config } from "wagmi";
import {
  estimateFeesPerGas,
  readContract,
  simulateContract,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import type { ActionStep } from "@/hooks/use-action";

const OPERATOR_SECONDS = 365 * 24 * 60 * 60;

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

export async function letJobMove(
  config: Config,
  report: (step: ActionStep) => void,
  input: { owner: Address; job: Address; tokens: readonly Address[] }
) {
  for (const token of input.tokens) {
    const allowed = await readContract(config, {
      address: token,
      abi: confidentialTokenAbi,
      functionName: "isOperator",
      args: [input.owner, input.job],
    });
    if (allowed) continue;
    const checked = {
      address: token,
      abi: confidentialTokenAbi,
      functionName: "setOperator",
      args: [input.job, Math.floor(Date.now() / 1000) + OPERATOR_SECONDS],
      account: input.owner,
      type: "eip1559",
    } as const;
    await simulateContract(config, checked);
    report("confirming");
    const hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
    await landed(config, report, hash);
    report("preparing");
  }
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
