"use client";

import { useState } from "react";
import {
  type Address,
  type Hash,
  type Hex,
  AtomicityNotSupportedError,
  AtomicReadyWalletRejectedUpgradeError,
  BaseError,
  MethodNotFoundRpcError,
  MethodNotSupportedRpcError,
  UnsupportedChainIdError,
} from "viem";
import { simulateCalls } from "viem/actions";
import { useCapabilities, useConfig, useConnection } from "wagmi";
import {
  estimateFeesPerGas,
  getPublicClient,
  sendCalls,
  sendTransaction,
  waitForCallsStatus,
  waitForTransactionReceipt,
} from "wagmi/actions";
import { appChain } from "@/config/chain";
import { NoWalletError, explainProblem } from "@/lib/errors";
import type { WalletCall } from "@/lib/wallet-calls";
import type { ActionStep } from "./use-action";

const BATCH_TIMEOUT_MS = 180_000;

export type ConfirmMode = "auto" | "steps";

interface BatchLog {
  address: Address;
  data: Hex;
  topics: readonly Hex[];
}

export interface BatchResult {
  hash: Hash;
  logs: readonly BatchLog[];
}

function stepsWouldWork(error: unknown) {
  if (explainProblem(error).kind === "cancelled") return true;
  return (
    error instanceof BaseError &&
    error.walk(
      (cause) =>
        cause instanceof AtomicReadyWalletRejectedUpgradeError ||
        cause instanceof AtomicityNotSupportedError ||
        cause instanceof UnsupportedChainIdError
    ) !== null
  );
}

function simulationUnavailable(error: unknown) {
  return (
    error instanceof BaseError &&
    error.walk(
      (cause) =>
        cause instanceof MethodNotFoundRpcError || cause instanceof MethodNotSupportedRpcError
    ) !== null
  );
}

export function useWalletBatch() {
  const config = useConfig();
  const connection = useConnection();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;
  const capabilities = useCapabilities({
    chainId: appChain.id,
    query: { enabled: account !== undefined, retry: false },
  });
  const [offerSteps, setOfferSteps] = useState(false);
  const atomic = capabilities.data?.atomic?.status;
  const canBatch = atomic === "supported" || atomic === "ready";

  async function simulate(owner: Address, calls: readonly WalletCall[]) {
    const client = getPublicClient(config, { chainId: appChain.id });
    if (!client) throw new Error(`No network client for chain ${appChain.id}.`);
    try {
      const { results } = await simulateCalls(client, { account: owner, calls });
      const failed = results.find((result) => result.status === "failure");
      if (failed) throw failed.error ?? new Error("The batch would not go through.");
    } catch (error) {
      if (simulationUnavailable(error)) return;
      throw error;
    }
  }

  async function sendOne(
    owner: Address,
    call: WalletCall,
    report: (step: ActionStep) => void
  ): Promise<BatchResult> {
    const { maxFeePerGas, maxPriorityFeePerGas } = await estimateFeesPerGas(config);
    report("confirming");
    const hash = await sendTransaction(config, {
      account: owner,
      chainId: appChain.id,
      to: call.to,
      data: call.data,
      value: call.value,
      type: "eip1559",
      maxFeePerGas,
      maxPriorityFeePerGas,
    });
    report("sending");
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new Error(`${hash} did not go through.`);
    return { hash, logs: receipt.logs };
  }

  async function sendBatch(
    calls: readonly WalletCall[],
    report: (step: ActionStep) => void
  ): Promise<BatchResult> {
    if (!account) throw new NoWalletError();
    setOfferSteps(false);
    await simulate(account, calls);
    const [only] = calls;
    if (only && calls.length === 1) return sendOne(account, only, report);
    report("confirming");
    let id: string;
    try {
      ({ id } = await sendCalls(config, {
        account,
        chainId: appChain.id,
        calls,
        forceAtomic: true,
      }));
    } catch (error) {
      setOfferSteps(stepsWouldWork(error));
      throw error;
    }
    report("sending");
    const result = await waitForCallsStatus(config, { id, timeout: BATCH_TIMEOUT_MS });
    const receipts = result.receipts ?? [];
    const last = receipts.at(-1);
    if (
      result.status !== "success" ||
      !last ||
      receipts.some((receipt) => receipt.status !== "success")
    ) {
      throw new Error(`Batch ${id} did not go through.`);
    }
    return { hash: last.transactionHash, logs: receipts.flatMap((receipt) => receipt.logs) };
  }

  function willBatch(mode: ConfirmMode) {
    if (mode === "steps") setOfferSteps(false);
    return canBatch && mode === "auto";
  }

  return {
    willBatch,
    sendBatch,
    offerSteps,
  };
}
