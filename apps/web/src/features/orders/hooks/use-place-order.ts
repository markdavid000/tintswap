"use client";

import { useQueryClient } from "@tanstack/react-query";
import { bscTestnetDeployment, tintLimitOrdersAbi } from "@tintswap/contracts";
import { type Hash, encodeFunctionData } from "viem";
import { useConfig, useConnection } from "wagmi";
import { simulateContract, writeContract } from "wagmi/actions";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import { useAction } from "@/hooks/use-action";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { type ConfirmMode, useWalletBatch } from "@/hooks/use-wallet-batch";
import { useEncrypt } from "@/hooks/use-zama";
import { NoWalletError } from "@/lib/errors";
import { missingOperators, operatorCall } from "@/lib/wallet-calls";
import { ordersCopy } from "../copy";
import { hiddenPair, limitForPair, sideAmounts } from "../lib/terms";
import { landed, letJobMove, networkFees } from "../lib/wallet-steps";

export interface OrderPlan {
  sell: AppToken;
  buy: AppToken;
  amount: bigint;
  rate: bigint;
  expiresAt: bigint;
}

export function usePlaceOrder(onDone?: (hash: Hash) => void) {
  const config = useConfig();
  const connection = useConnection();
  const queryClient = useQueryClient();
  const { mutateAsync: encrypt } = useEncrypt();
  const refreshBalances = useRefreshHiddenBalances();
  const recordActivity = useRecordActivity();
  const batch = useWalletBatch();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  const action = useAction({
    id: "limit-place",
    working: ordersCopy.limit.placing,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.limit.placed,
    run: async (report, plan: OrderPlan, mode: ConfirmMode = "auto"): Promise<Hash> => {
      const orders = bscTestnetDeployment.limitOrders;
      if (!orders) throw new Error("Limit orders are not set up on the network yet.");
      if (!account) throw new NoWalletError();
      const owner = account;
      const pair = hiddenPair(plan.sell.confidentialAddress, plan.buy.confidentialAddress);
      const [amountA, amountB] = sideAmounts(pair.sellsA, plan.amount);
      const sealing = encrypt({
        values: [
          { type: "euint64" as const, value: amountA },
          { type: "euint64" as const, value: amountB },
          { type: "ebool" as const, value: pair.sellsA },
          { type: "euint64" as const, value: limitForPair(pair.sellsA, plan.rate) },
        ],
        contractAddress: orders,
        userAddress: owner,
      });
      const createArgs = (sealed: Awaited<typeof sealing>) => {
        const [handleA, handleB, sellsA, limitPrice] = sealed.encryptedValues;
        if (!handleA || !handleB || !sellsA || !limitPrice) {
          throw new Error("The order could not be hidden.");
        }
        return [
          {
            tokenA: pair.tokenA,
            tokenB: pair.tokenB,
            expiresAt: plan.expiresAt,
            amountA: handleA,
            amountB: handleB,
            sellsA,
            limitPrice,
            proof: sealed.inputProof,
          },
        ] as const;
      };
      let hash: Hash;
      if (batch.willBatch(mode)) {
        const [sealed, missing] = await Promise.all([
          sealing,
          missingOperators(config, { owner, spender: orders, tokens: [pair.tokenA, pair.tokenB] }),
        ]);
        ({ hash } = await batch.sendBatch(
          [
            ...missing.map((token) => operatorCall(token, orders)),
            {
              to: orders,
              data: encodeFunctionData({
                abi: tintLimitOrdersAbi,
                functionName: "create",
                args: createArgs(sealed),
              }),
            },
          ],
          report
        ));
      } else {
        const [sealed] = await Promise.all([
          sealing,
          letJobMove(config, report, { owner, job: orders, tokens: [pair.tokenA, pair.tokenB] }),
        ]);
        const checked = {
          address: orders,
          abi: tintLimitOrdersAbi,
          functionName: "create",
          args: createArgs(sealed),
          account: owner,
          type: "eip1559",
        } as const;
        await simulateContract(config, checked);
        report("confirming");
        hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
        await landed(config, report, hash);
      }
      await Promise.all([
        refreshBalances([plan.sell, plan.buy]),
        queryClient.invalidateQueries({ queryKey: ["orders", "limit"] }),
        recordActivity(owner, {
          kind: "limit",
          step: "placed",
          hash,
          time: Math.floor(Date.now() / 1000),
          tokens: [plan.sell, plan.buy],
        }),
      ]);
      return hash;
    },
    onDone,
  });

  return { ...action, offerSteps: batch.offerSteps };
}
