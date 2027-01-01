import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import type { Hex, PublicClient, WalletClient } from "viem";

export interface RevealedAnswer {
  result: boolean;
  decryptionProof: Hex;
}

function asBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (value === 0n || value === 1n) return value === 1n;
  throw new Error("The public answer was not a yes or no.");
}

export async function revealAnswer(
  answer: Hex,
  clients: { publicClient: PublicClient; walletClient: WalletClient }
): Promise<RevealedAnswer> {
  const sdk = new ZamaSDK(
    createConfig({
      chains: [bscTestnet],
      publicClient: clients.publicClient,
      walletClient: clients.walletClient,
      relayers: { [bscTestnet.id]: node() },
    })
  );
  const { clearValues, decryptionProof } = await sdk.decryption.decryptPublicValues([answer]);
  return { result: asBoolean(clearValues[answer]), decryptionProof };
}
