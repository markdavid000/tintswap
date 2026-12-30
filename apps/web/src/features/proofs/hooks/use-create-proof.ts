"use client";

import { bscTestnetDeployment, confidentialTokenAbi, tintProofsAbi } from "@tintswap/contracts";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { type Address, type Hex, parseAbi, zeroHash } from "viem";
import { useConfig, useConnection } from "wagmi";
import {
  estimateFeesPerGas,
  readContract,
  simulateContract,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import { type ActionStep, useAction } from "@/hooks/use-action";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { NoWalletError } from "@/lib/errors";
import { proofsCopy } from "../copy";
import { proofIdFromLogs } from "../lib/proof";
import { requestCheck } from "../lib/request-check";

const ACL = bscTestnet.aclContractAddress;
const ACL_ABI = parseAbi([
  "function allow(bytes32 handle, address account)",
  "function isAllowed(bytes32 handle, address account) view returns (bool)",
]);

export interface ProofPlan {
  token: AppToken;
  threshold: bigint;
}

export interface CreatedProof {
  proofId: bigint;
}

export function useCreateProof(onCreated: (created: CreatedProof) => void) {
  const config = useConfig();
  const connection = useConnection();
  const recordActivity = useRecordActivity();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  async function fees() {
    const { maxFeePerGas, maxPriorityFeePerGas } = await estimateFeesPerGas(config);
    return { maxFeePerGas, maxPriorityFeePerGas };
  }

  async function letProofsRead(
    report: (step: ActionStep) => void,
    owner: Address,
    proofs: Address,
    handle: Hex
  ) {
    const allowed = await readContract(config, {
      address: ACL,
      abi: ACL_ABI,
      functionName: "isAllowed",
      args: [handle, proofs],
    });
    if (allowed) return;
    const checked = {
      address: ACL,
      abi: ACL_ABI,
      functionName: "allow",
      args: [handle, proofs],
      account: owner,
      type: "eip1559",
    } as const;
    await simulateContract(config, checked);
    report("confirming");
    const hash = await writeContract(config, { ...checked, ...(await fees()) });
    report("sending");
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new Error(`Letting the check read ${hash} failed.`);
    report("preparing");
  }

  return useAction({
    id: "proof-create",
    working: proofsCopy.creating,
    confirmInWallet: proofsCopy.confirmInWallet,
    done: proofsCopy.created,
    run: async (report, plan: ProofPlan): Promise<CreatedProof> => {
      if (!account) throw new NoWalletError();
      const owner = account;
      const proofs = bscTestnetDeployment.proofs;
      if (!proofs) throw new Error("Balance proofs are not set up yet.");
      const handle = await readContract(config, {
        address: plan.token.confidentialAddress,
        abi: confidentialTokenAbi,
        functionName: "confidentialBalanceOf",
        args: [owner],
      });
      if (handle === zeroHash) throw new Error(`There is no hidden ${plan.token.key} balance.`);
      await letProofsRead(report, owner, proofs, handle);
      const checked = {
        address: proofs,
        abi: tintProofsAbi,
        functionName: "prove",
        args: [plan.token.confidentialAddress, plan.threshold],
        account: owner,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await fees()) });
      report("sending");
      const receipt = await waitForTransactionReceipt(config, { hash });
      if (receipt.status !== "success") throw new Error(`Proof ${hash} did not go through.`);
      const proofId = proofIdFromLogs(receipt.logs, proofs);
      if (proofId === null) throw new Error(`Proof ${hash} has no number.`);
      await recordActivity(owner, {
        kind: "proof",
        hash,
        time: Math.floor(Date.now() / 1000),
        tokens: [plan.token],
        threshold: plan.threshold,
        proofId,
      });
      requestCheck(proofId).catch((error: unknown) =>
        console.error(`Asking to check proof ${proofId} failed.`, error)
      );
      return { proofId };
    },
    onDone: onCreated,
  });
}
