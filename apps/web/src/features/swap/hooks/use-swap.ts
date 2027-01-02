"use client";

import {
  bscTestnetDeployment,
  confidentialTokenAbi,
  tintPricesAbi,
  tintSwapPoolAbi,
} from "@tintswap/contracts";
import { type Address, type Hash, type Hex, encodeFunctionData } from "viem";
import { useConfig, useConnection } from "wagmi";
import {
  estimateFeesPerGas,
  readContract,
  simulateContract,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { appChain } from "@/config/chain";
import { type AppToken, SWAP_POOLS } from "@/config/tokens";
import { type ActionStep, useAction } from "@/hooks/use-action";
import { toPublicUnits } from "@/hooks/use-public-balance";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { type BatchResult, type ConfirmMode, useWalletBatch } from "@/hooks/use-wallet-batch";
import { useEncrypt, useLoadZamaSdk } from "@/hooks/use-zama";
import { LandedFailedError, NoWalletError } from "@/lib/errors";
import { freshUpdates } from "@/lib/price-updates";
import { missingOperators, operatorCall, operatorUntil, shieldCalls } from "@/lib/wallet-calls";
import { swapCopy } from "../copy";
import { type SwapRequestPlan, buildSwapRequest } from "../lib/swap-request";
import { transferHandle } from "../lib/swap-result";

const PRICES = bscTestnetDeployment.prices;

export type SwapFrom = "hidden" | "visible";

export interface SwapPlan {
  sell: AppToken;
  buy: AppToken;
  amount: bigint;
  minimum: bigint;
  deadlineMinutes: number;
  from: SwapFrom;
}

export interface SwapOutcome {
  from: SwapFrom;
  sold: AppToken;
  bought: AppToken;
  received: Hex | null;
  refunded: Hex | null;
  receipt: Hash;
}

function poolFor(plan: SwapPlan): Address {
  if (plan.sell.pool !== plan.buy.pool) throw new Error("These tokens trade in different pools.");
  const pool = SWAP_POOLS[plan.sell.pool];
  if (!pool) throw new Error(`The ${plan.sell.pool} pool is not deployed yet.`);
  return pool;
}

type Sealed = { encryptedValues: readonly Hex[]; inputProof: Hex };

async function hideAmounts(
  encrypt: (input: {
    values: { type: "euint64"; value: bigint }[];
    contractAddress: Address;
    userAddress: Address;
  }) => Promise<Sealed>,
  request: SwapRequestPlan,
  pool: Address,
  owner: Address
) {
  return encrypt({
    values: request.values.map((value) => ({ type: "euint64" as const, value })),
    contractAddress: pool,
    userAddress: owner,
  });
}

function swapArgs(request: SwapRequestPlan, sealed: Sealed, updates: readonly Hex[]) {
  const [amountA, amountB, minOutA, minOutB] = sealed.encryptedValues;
  if (!amountA || !amountB || !minOutA || !minOutB) {
    throw new Error("The swap amounts could not be hidden.");
  }
  return [
    {
      tokenA: request.tokenA,
      tokenB: request.tokenB,
      deadline: request.deadline,
      amountA,
      amountB,
      minOutA,
      minOutB,
    },
    sealed.inputProof,
    updates,
  ] as const;
}

export function useSwap(onDone?: (outcome: SwapOutcome) => void) {
  const config = useConfig();
  const connection = useConnection();
  const { mutateAsync: encrypt } = useEncrypt();
  const loadSdk = useLoadZamaSdk();
  const refreshBalances = useRefreshHiddenBalances();
  const recordActivity = useRecordActivity();
  const batch = useWalletBatch();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  async function fees() {
    const { maxFeePerGas, maxPriorityFeePerGas } = await estimateFeesPerGas(config);
    return { maxFeePerGas, maxPriorityFeePerGas };
  }

  async function pricesFor(plan: SwapPlan) {
    const updates = await freshUpdates([plan.sell, plan.buy]);
    const updateFee =
      updates.length === 0
        ? 0n
        : await readContract(config, {
            address: PRICES,
            abi: tintPricesAbi,
            functionName: "pythUpdateFee",
            args: [updates],
          });
    return { updates, updateFee };
  }

  async function letPoolMove(
    report: (step: ActionStep) => void,
    owner: Address,
    pool: Address,
    plan: SwapPlan
  ) {
    const missing = await missingOperators(config, {
      owner,
      spender: pool,
      tokens: [plan.sell.confidentialAddress, plan.buy.confidentialAddress],
    });
    for (const token of missing) {
      const checked = {
        address: token,
        abi: confidentialTokenAbi,
        functionName: "setOperator",
        args: [pool, operatorUntil()],
        account: owner,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await fees()) });
      report("sending");
      const receipt = await waitForTransactionReceipt(config, { hash });
      if (receipt.status !== "success") throw new Error(`Enabling ${token} in ${hash} failed.`);
      report("preparing");
    }
  }

  async function shieldFirst(report: (step: ActionStep) => void, plan: SwapPlan) {
    report("confirming");
    const sdk = await loadSdk();
    await sdk
      .createWrappedToken(plan.sell.confidentialAddress)
      .shield(toPublicUnits(plan.sell, plan.amount), {
        approvalStrategy: "exact",
        onApprovalSubmitted: () => report("confirming"),
        onShieldSubmitted: () => report("sending"),
      });
    report("preparing");
  }

  async function swapStepByStep(
    report: (step: ActionStep) => void,
    owner: Address,
    pool: Address,
    plan: SwapPlan,
    request: SwapRequestPlan
  ): Promise<BatchResult> {
    const [sealed] = await Promise.all([
      hideAmounts(encrypt, request, pool, owner),
      (async () => {
        if (plan.from === "visible") await shieldFirst(report, plan);
        await letPoolMove(report, owner, pool, plan);
      })(),
    ]);
    const { updates, updateFee } = await pricesFor(plan);
    const checked = {
      address: pool,
      abi: tintSwapPoolAbi,
      functionName: "swap",
      args: swapArgs(request, sealed, updates),
      value: updateFee,
      account: owner,
      type: "eip1559",
    } as const;
    await simulateContract(config, checked);
    report("confirming");
    const hash = await writeContract(config, { ...checked, ...(await fees()) });
    report("sending");
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") {
      await simulateContract(config, checked);
      throw new LandedFailedError(`Swap ${hash}`);
    }
    return { hash, logs: receipt.logs };
  }

  async function swapTogether(
    report: (step: ActionStep) => void,
    owner: Address,
    pool: Address,
    plan: SwapPlan,
    request: SwapRequestPlan
  ): Promise<BatchResult> {
    const [sealed, missing, shielding] = await Promise.all([
      hideAmounts(encrypt, request, pool, owner),
      missingOperators(config, {
        owner,
        spender: pool,
        tokens: [plan.sell.confidentialAddress, plan.buy.confidentialAddress],
      }),
      plan.from === "visible"
        ? shieldCalls(config, {
            owner,
            wrapper: plan.sell.confidentialAddress,
            underlying: plan.sell.address,
            amount: toPublicUnits(plan.sell, plan.amount),
          })
        : [],
    ]);
    const { updates, updateFee } = await pricesFor(plan);
    const checked = {
      address: pool,
      abi: tintSwapPoolAbi,
      functionName: "swap",
      args: swapArgs(request, sealed, updates),
      value: updateFee,
      account: owner,
      type: "eip1559",
    } as const;
    try {
      return await batch.sendBatch(
        [
          ...shielding,
          ...missing.map((token) => operatorCall(token, pool)),
          {
            to: pool,
            data: encodeFunctionData({
              abi: tintSwapPoolAbi,
              functionName: "swap",
              args: checked.args,
            }),
            value: updateFee,
          },
        ],
        report
      );
    } catch (error) {
      if (error instanceof LandedFailedError) await simulateContract(config, checked);
      throw error;
    }
  }

  async function unshieldAfter(
    report: (step: ActionStep) => void,
    owner: Address,
    token: AppToken,
    received: Hex
  ) {
    const checked = {
      address: token.confidentialAddress,
      abi: confidentialTokenAbi,
      functionName: "unwrap",
      args: [owner, owner, received],
      account: owner,
      type: "eip1559",
    } as const;
    await simulateContract(config, checked);
    report("confirming");
    const hash = await writeContract(config, { ...checked, ...(await fees()) });
    report("sending");
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success")
      throw new Error(`Unshielding ${token.key} in ${hash} failed.`);
    const sdk = await loadSdk();
    await sdk.createWrappedToken(token.confidentialAddress).resumeUnshield(hash, {
      onFinalizing: () => report("confirming"),
      onFinalizeSubmitted: () => report("sending"),
    });
  }

  const swap = useAction({
    id: "swap",
    working: swapCopy.swapping,
    confirmInWallet: swapCopy.confirmInWallet,
    run: async (report, plan: SwapPlan, mode: ConfirmMode = "auto"): Promise<SwapOutcome> => {
      if (!account) throw new NoWalletError();
      const owner = account;
      const pool = poolFor(plan);
      const deadline = BigInt(Math.floor(Date.now() / 1000) + plan.deadlineMinutes * 60);
      const request = buildSwapRequest({
        sell: plan.sell.confidentialAddress,
        buy: plan.buy.confidentialAddress,
        amount: plan.amount,
        minimum: plan.minimum,
        deadline,
      });
      const { hash, logs } = batch.willBatch(mode)
        ? await swapTogether(report, owner, pool, plan, request)
        : await swapStepByStep(report, owner, pool, plan, request);
      const received = transferHandle(logs, {
        token: plan.buy.confidentialAddress,
        from: pool,
        to: owner,
      });
      if (plan.from === "visible") {
        if (!received) throw new Error(`No hidden amount arrived in ${hash} to unshield.`);
        await unshieldAfter(report, owner, plan.buy, received);
      }
      await Promise.all([
        refreshBalances([plan.sell, plan.buy]),
        recordActivity(owner, {
          kind: "swap",
          hash,
          time: Math.floor(Date.now() / 1000),
          tokens: [plan.sell, plan.buy],
        }),
      ]);
      return {
        from: plan.from,
        sold: plan.sell,
        bought: plan.buy,
        received,
        refunded: transferHandle(logs, {
          token: plan.sell.confidentialAddress,
          from: pool,
          to: owner,
        }),
        receipt: hash,
      };
    },
    onDone,
  });

  return { ...swap, offerSteps: batch.offerSteps };
}
