import { bscTestnetDeployment, tintProofsAbi } from "@tintswap/contracts";
import {
  type Address,
  type Hash,
  type PublicClient,
  type WalletClient,
  createPublicClient,
  createWalletClient,
  http,
  zeroAddress,
} from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { appChain } from "@/config/chain";
import { bscRpcUrl, relayerMnemonic } from "@/config/server-env";
import { revealAnswer } from "./proof-reveal.server";
import { isOutOfFees, refusalName } from "./relayer.server";

export type ProofCheck =
  | { proofId: bigint; status: "checked"; result: boolean; hash: Hash }
  | { proofId: bigint; status: "already-checked" }
  | { proofId: bigint; status: "unknown" }
  | { proofId: bigint; status: "waiting" }
  | { proofId: bigint; status: "busy" };

const REVEAL_RETRY_MS = 2_000;
export const REVEAL_WINDOW_MS = 30_000;
const MAX_PROOFS_PER_REQUEST = 10;

const checking = new Set<string>();

interface Clients {
  proofs: Address;
  publicClient: PublicClient;
  walletClient: WalletClient;
  account: ReturnType<typeof mnemonicToAccount>;
}

function setUp(): Clients | null {
  const mnemonic = relayerMnemonic();
  const proofs = bscTestnetDeployment.proofs;
  if (!mnemonic || !proofs) return null;
  const account = mnemonicToAccount(mnemonic);
  const transport = http(bscRpcUrl());
  return {
    proofs,
    account,
    publicClient: createPublicClient({ chain: appChain, transport }),
    walletClient: createWalletClient({ account, chain: appChain, transport }),
  };
}

function pause(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function revealWithRetry(answer: `0x${string}`, clients: Clients) {
  const startedAt = Date.now();
  for (;;) {
    try {
      return await revealAnswer(answer, clients);
    } catch (error) {
      if (Date.now() - startedAt + REVEAL_RETRY_MS > REVEAL_WINDOW_MS) {
        console.error("The public answer is not ready yet.", error);
        return null;
      }
      await pause(REVEAL_RETRY_MS);
    }
  }
}

async function checkOne(proofId: bigint, clients: Clients): Promise<ProofCheck> {
  const proof = await clients.publicClient.readContract({
    address: clients.proofs,
    abi: tintProofsAbi,
    functionName: "proofOf",
    args: [proofId],
  });
  if (proof.holder === zeroAddress) return { proofId, status: "unknown" };
  if (proof.finalized) return { proofId, status: "already-checked" };
  const revealed = await revealWithRetry(proof.answer, clients);
  if (!revealed) return { proofId, status: "waiting" };
  try {
    const { request } = await clients.publicClient.simulateContract({
      account: clients.account,
      address: clients.proofs,
      abi: tintProofsAbi,
      functionName: "finalize",
      args: [proofId, revealed.result, revealed.decryptionProof],
    });
    const hash = await clients.walletClient.writeContract(request);
    const receipt = await clients.publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success")
      throw new Error(`Checking proof ${proofId} in ${hash} failed.`);
    return { proofId, status: "checked", result: revealed.result, hash };
  } catch (error) {
    const errorName = refusalName(error);
    if (errorName === "AlreadyFinalized") return { proofId, status: "already-checked" };
    if (errorName === "UnknownProof") return { proofId, status: "unknown" };
    if (isOutOfFees(error)) {
      console.error(`The relayer ${clients.account.address} has run out of test BNB for its fees.`);
    }
    throw error;
  }
}

export async function checkProofs(proofIds: readonly bigint[]): Promise<ProofCheck[] | null> {
  const clients = setUp();
  if (!clients) return null;
  const results: ProofCheck[] = [];
  for (const proofId of proofIds.slice(0, MAX_PROOFS_PER_REQUEST)) {
    const key = proofId.toString();
    if (checking.has(key)) {
      results.push({ proofId, status: "busy" });
      continue;
    }
    checking.add(key);
    try {
      results.push(await checkOne(proofId, clients));
    } finally {
      checking.delete(key);
    }
  }
  return results;
}

export async function waitingProofIds(): Promise<bigint[] | null> {
  const clients = setUp();
  if (!clients) return null;
  const ids = await clients.publicClient.readContract({
    address: clients.proofs,
    abi: tintProofsAbi,
    functionName: "pendingProofs",
  });
  return [...ids];
}
