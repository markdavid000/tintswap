"use client";

import {
  bscTestnetDeployment,
  confidentialTokenAbi,
  tintPricesAbi,
  tintSwapPoolAbi,
} from "@tintswap/contracts";
import { useEncrypt, useZamaSDK } from "@zama-fhe/react-sdk";
import type { Address, Hash, Hex } from "viem";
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
import { NoWalletError } from "@/lib/errors";
import { swapCopy } from "../copy";
import { buildSwapRequest } from "../lib/swap-request";
import { transferHandle } from "../lib/swap-result";

const PRICES = bscTestnetDeployment.prices;
const OPERATOR_SECONDS = 365 * 24 * 60 * 60;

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

function readUpdates(body: unknown): Hex[] {
  if (typeof body !== "object" || body === null || !("updates" in body)) {
    throw new Error("The price service sent no updates.");
  }
  const updates = body.updates;
  if (!Array.isArray(updates) || !updates.every((item) => /^0x[0-9a-f]*$/i.test(String(item)))) {
    throw new Error("The price service sent unreadable updates.");
  }
  return updates.map((item) => item as Hex);
}

async function freshUpdates(tokens: readonly AppToken[]): Promise<Hex[]> {
  const ids = tokens.flatMap((token) => (token.price.kind === "pyth" ? [token.price.priceId] : []));
  if (ids.length === 0) return [];
  const response = await fetch(`/api/prices?ids=${ids.join(",")}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Prices answered ${response.status}.`);
  return readUpdates(await response.json());
}

function poolFor(plan: SwapPlan): Address {
  if (plan.sell.pool !== plan.buy.pool) throw new Error("These tokens trade in different pools.");
  const pool = SWAP_POOLS[plan.sell.pool];
  if (!pool) throw new Error(`The ${plan.sell.pool} pool is not deployed yet.`);
  return pool;
}

export function useSwap(onDone?: (outcome: SwapOutcome) => void) {
  const config = useConfig();
  const connection = useConnection();
  const { mutateAsync: encrypt } = useEncrypt();
  const sdk = useZamaSDK();
  const refreshBalances = useRefreshHiddenBalances();
  const recordActivity = useRecordActivity();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  async function fees() {
    const { maxFeePerGas, maxPriorityFeePerGas } = await estimateFeesPerGas(config);
    return { maxFeePerGas, maxPriorityFeePerGas };
  }

  async function letPoolMove(
    report: (step: ActionStep) => void,
    owner: Address,
    pool: Address,
    token: AppToken
  ) {
    const allowed = await readContract(config, {
      address: token.confidentialAddress,
      abi: confidentialTokenAbi,
      functionName: "isOperator",
      args: [owner, pool],
    });
    if (allowed) return;
    const until = Math.floor(Date.now() / 1000) + OPERATOR_SECONDS;
    const checked = {
      address: token.confidentialAddress,
      abi: confidentialTokenAbi,
      functionName: "setOperator",
      args: [pool, until],
      account: owner,
      type: "eip1559",
    } as const;
    await simulateContract(config, checked);
    report("confirming");
    const hash = await writeContract(config, { ...checked, ...(await fees()) });
    report("sending");
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new Error(`Enabling ${token.key} in ${hash} failed.`);
    report("preparing");
  }

  async function shieldFirst(report: (step: ActionStep) => void, plan: SwapPlan) {
    report("confirming");
    await sdk
      .createWrappedToken(plan.sell.confidentialAddress)
      .shield(toPublicUnits(plan.sell, plan.amount), {
        approvalStrategy: "exact",
        onApprovalSubmitted: () => report("confirming"),
        onShieldSubmitted: () => report("sending"),
      });
    report("preparing");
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
    await sdk.createWrappedToken(token.confidentialAddress).resumeUnshield(hash, {
      onFinalizing: () => report("confirming"),
      onFinalizeSubmitted: () => report("sending"),
    });
  }

  const swap = useAction({
    id: "swap",
    working: swapCopy.swapping,
    confirmInWallet: swapCopy.confirmInWallet,
    run: async (report, plan: SwapPlan): Promise<SwapOutcome> => {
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
      const [sealed] = await Promise.all([
        encrypt({
          values: request.values.map((value) => ({ type: "euint64" as const, value })),
          contractAddress: pool,
          userAddress: owner,
        }),
        (async () => {
          if (plan.from === "visible") await shieldFirst(report, plan);
          await letPoolMove(report, owner, pool, plan.sell);
          await letPoolMove(report, owner, pool, plan.buy);
        })(),
      ]);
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
      const [amountA, amountB, minOutA, minOutB] = sealed.encryptedValues;
      if (!amountA || !amountB || !minOutA || !minOutB) {
        throw new Error("The swap amounts could not be hidden.");
      }
      const checked = {
        address: pool,
        abi: tintSwapPoolAbi,
        functionName: "swap",
        args: [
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
        ],
        value: updateFee,
        account,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await fees()) });
      report("sending");
      const receipt = await waitForTransactionReceipt(config, { hash });
      if (receipt.status !== "success") throw new Error(`Swap ${hash} did not go through.`);
      const received = transferHandle(receipt.logs, {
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
        refunded: transferHandle(receipt.logs, {
          token: plan.sell.confidentialAddress,
          from: pool,
          to: owner,
        }),
        receipt: hash,
      };
    },
    onDone,
  });

  return swap;
}
