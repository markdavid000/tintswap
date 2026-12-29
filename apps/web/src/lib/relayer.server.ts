import { bscTestnetDeployment, tintFaucetAbi } from "@tintswap/contracts";
import {
  type Address,
  type Hash,
  BaseError,
  ContractFunctionRevertedError,
  InsufficientFundsError,
  createPublicClient,
  createWalletClient,
  http,
} from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { appChain } from "@/config/chain";
import { bscRpcUrl, relayerMnemonic } from "@/config/server-env";

export type RelayOutcome =
  { kind: "sent"; hash: Hash } | { kind: "refused"; errorName: string } | { kind: "unavailable" };

export function refusalName(error: unknown): string | null {
  if (!(error instanceof BaseError)) return null;
  const reverted = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
  return reverted instanceof ContractFunctionRevertedError
    ? (reverted.data?.errorName ?? null)
    : null;
}

export function isOutOfFees(error: unknown): boolean {
  return (
    error instanceof BaseError &&
    error.walk((cause) => cause instanceof InsufficientFundsError) instanceof InsufficientFundsError
  );
}

export async function relayFeeDrip(user: Address): Promise<RelayOutcome> {
  const mnemonic = relayerMnemonic();
  if (!mnemonic) return { kind: "unavailable" };
  const account = mnemonicToAccount(mnemonic);
  const transport = http(bscRpcUrl());
  const publicClient = createPublicClient({ chain: appChain, transport });
  const wallet = createWalletClient({ account, chain: appChain, transport });
  try {
    const { request } = await publicClient.simulateContract({
      account,
      address: bscTestnetDeployment.faucet,
      abi: tintFaucetAbi,
      functionName: "claimFeeDripFor",
      args: [user],
    });
    const hash = await wallet.writeContract(request);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success")
      throw new Error(`Relayed fee drip ${hash} did not go through.`);
    return { kind: "sent", hash };
  } catch (error) {
    if (isOutOfFees(error)) {
      console.error(`The relayer ${account.address} has run out of test BNB for its fees.`);
      return { kind: "unavailable" };
    }
    const errorName = refusalName(error);
    if (errorName === "NotRelayer") return { kind: "unavailable" };
    if (errorName) return { kind: "refused", errorName };
    throw error;
  }
}
