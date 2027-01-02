"use client";

import { useQueryClient } from "@tanstack/react-query";
import { bnbShieldAbi, bscTestnetDeployment, wbnbAbi } from "@tintswap/contracts";
import {
  usePendingUnshield,
  useResumeUnshield,
  useShield as useZamaShield,
  useUnshield as useZamaUnshield,
} from "@/hooks/use-zama";
import type { Address, Hash } from "viem";
import { zeroAddress } from "viem";
import { useConfig, useConnection } from "wagmi";
import {
  estimateFeesPerGas,
  simulateContract,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import { type ActionStep, useAction } from "@/hooks/use-action";
import { NATIVE_KEY, toPublicUnits } from "@/hooks/use-public-balance";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { type ConfirmMode, useWalletBatch } from "@/hooks/use-wallet-batch";
import { formatAmount } from "@/lib/amount";
import { NoWalletError } from "@/lib/errors";
import { shieldCalls } from "@/lib/wallet-calls";
import { shieldCopy } from "../copy";
import { unshieldedAmount } from "../lib/unshield";

const BNB_SHIELD = bscTestnetDeployment.bnbShield;

export type ShieldMode = "shield" | "unshield";

export interface ShieldPlan {
  mode: ShieldMode;
  token: AppToken;
  amount: bigint;
}

export interface ShieldOutcome {
  mode: ShieldMode;
  token: AppToken;
  amount: bigint;
  receipt: Hash;
}

function now() {
  return Math.floor(Date.now() / 1000);
}

export function shieldDoneLabel(outcome: ShieldOutcome) {
  const label = outcome.mode === "shield" ? shieldCopy.shielded : shieldCopy.unshielded;
  return label(formatAmount(outcome.amount, outcome.token.decimals), outcome.token.symbol);
}

export function useShieldActions(
  token: AppToken | null,
  mode: ShieldMode,
  onDone?: (outcome: ShieldOutcome) => void
) {
  const config = useConfig();
  const connection = useConnection();
  const queryClient = useQueryClient();
  const refreshHidden = useRefreshHiddenBalances();
  const recordActivity = useRecordActivity();
  const batch = useWalletBatch();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;
  const wrapper = token?.confidentialAddress ?? zeroAddress;
  const zamaShield = useZamaShield({ address: wrapper });
  const zamaUnshield = useZamaUnshield(wrapper);
  const resume = useResumeUnshield(wrapper);
  const pending = usePendingUnshield(wrapper, { enabled: token !== null && account !== undefined });

  async function fees() {
    const { maxFeePerGas, maxPriorityFeePerGas } = await estimateFeesPerGas(config);
    return { maxFeePerGas, maxPriorityFeePerGas };
  }

  async function landed(report: (step: ActionStep) => void, write: () => Promise<Hash>) {
    report("confirming");
    const hash = await write();
    report("sending");
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new Error(`${hash} did not go through.`);
    return receipt;
  }

  async function refreshVisible() {
    await queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "readContract" || query.queryKey[0] === "balance",
    });
  }

  async function turnIntoBnb(
    report: (step: ActionStep) => void,
    owner: Address,
    bnb: AppToken,
    amount: bigint
  ) {
    const checked = {
      address: bnb.address,
      abi: wbnbAbi,
      functionName: "withdraw",
      args: [amount],
      account: owner,
      type: "eip1559",
    } as const;
    await simulateContract(config, checked);
    await landed(report, async () => writeContract(config, { ...checked, ...(await fees()) }));
  }

  async function finish(owner: Address, outcome: ShieldOutcome) {
    await Promise.all([
      refreshHidden([outcome.token]),
      refreshVisible(),
      recordActivity(owner, {
        kind: outcome.mode,
        hash: outcome.receipt,
        time: now(),
        tokens: [outcome.token],
        amount: outcome.amount,
      }),
    ]);
    return outcome;
  }

  async function shieldTokens(
    report: (step: ActionStep) => void,
    owner: Address,
    plan: ShieldPlan,
    mode: ConfirmMode
  ): Promise<Hash> {
    const raw = toPublicUnits(plan.token, plan.amount);
    if (plan.token.key === NATIVE_KEY) {
      const checked = {
        address: BNB_SHIELD,
        abi: bnbShieldAbi,
        functionName: "shield",
        value: raw,
        account: owner,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      const receipt = await landed(report, async () =>
        writeContract(config, { ...checked, ...(await fees()) })
      );
      return receipt.transactionHash;
    }
    if (batch.willBatch(mode)) {
      const calls = await shieldCalls(config, {
        owner,
        wrapper: plan.token.confidentialAddress,
        underlying: plan.token.address,
        amount: raw,
      });
      const sent = await batch.sendBatch(calls, report);
      return sent.hash;
    }
    report("confirming");
    const result = await zamaShield.mutateAsync({
      amount: raw,
      approvalStrategy: "exact",
      onApprovalSubmitted: () => report("confirming"),
      onShieldSubmitted: () => report("sending"),
    });
    return result.txHash;
  }

  async function unshieldTokens(
    report: (step: ActionStep) => void,
    owner: Address,
    plan: ShieldPlan
  ): Promise<{ hash: Hash; amount: bigint }> {
    report("confirming");
    const result = await zamaUnshield.mutateAsync({
      amount: plan.amount,
      onUnwrapSubmitted: () => report("sending"),
      onFinalizing: () => report("confirming"),
      onFinalizeSubmitted: () => report("sending"),
    });
    const amount = unshieldedAmount(result.receipt.logs, plan.token.confidentialAddress, owner);
    if (amount === null) throw new Error(`No finished unshield for ${owner} in ${result.txHash}.`);
    if (plan.token.key === NATIVE_KEY && amount > 0n) {
      await turnIntoBnb(report, owner, plan.token, toPublicUnits(plan.token, amount));
    }
    return { hash: result.txHash, amount };
  }

  const action = useAction({
    id: "shield",
    working: mode === "shield" ? shieldCopy.shielding : shieldCopy.unshielding,
    confirmInWallet: shieldCopy.confirmInWallet,
    run: async (report, plan: ShieldPlan, mode: ConfirmMode = "auto"): Promise<ShieldOutcome> => {
      if (!account) throw new NoWalletError();
      const owner = account;
      if (plan.mode === "shield") {
        const hash = await shieldTokens(report, owner, plan, mode);
        return finish(owner, { ...plan, receipt: hash });
      }
      const { hash, amount } = await unshieldTokens(report, owner, plan);
      return finish(owner, { mode: "unshield", token: plan.token, amount, receipt: hash });
    },
    onDone: (outcome) => onDone?.(outcome),
  });

  const finishPending = useAction({
    id: "finish-unshield",
    working: shieldCopy.finishing,
    confirmInWallet: shieldCopy.confirmInWallet,
    done: shieldCopy.finished,
    run: async (report, unwrapTxHash: Hash, pendingToken: AppToken): Promise<ShieldOutcome> => {
      if (!account) throw new NoWalletError();
      const owner = account;
      report("confirming");
      const result = await resume.mutateAsync({
        unwrapTxHash,
        onFinalizing: () => report("confirming"),
        onFinalizeSubmitted: () => report("sending"),
      });
      const amount = unshieldedAmount(result.receipt.logs, pendingToken.confidentialAddress, owner);
      if (amount === null)
        throw new Error(`No finished unshield for ${owner} in ${result.txHash}.`);
      if (pendingToken.key === NATIVE_KEY && amount > 0n) {
        await turnIntoBnb(report, owner, pendingToken, toPublicUnits(pendingToken, amount));
      }
      return finish(owner, {
        mode: "unshield",
        token: pendingToken,
        amount,
        receipt: result.txHash,
      });
    },
  });

  return {
    action,
    offerSteps: batch.offerSteps,
    pending: token && pending.data ? { token, unwrapTxHash: pending.data } : null,
    finishPending,
  };
}
