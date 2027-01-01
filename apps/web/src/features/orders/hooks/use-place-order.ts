"use client";

import { useQueryClient } from "@tanstack/react-query";
import { bscTestnetDeployment, tintLimitOrdersAbi } from "@tintswap/contracts";
import type { Hash } from "viem";
import { useConfig, useConnection } from "wagmi";
import { simulateContract, writeContract } from "wagmi/actions";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import { useAction } from "@/hooks/use-action";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { useEncrypt } from "@/hooks/use-zama";
import { NoWalletError } from "@/lib/errors";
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
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  return useAction({
    id: "limit-place",
    working: ordersCopy.limit.placing,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.limit.placed,
    run: async (report, plan: OrderPlan): Promise<Hash> => {
      const orders = bscTestnetDeployment.limitOrders;
      if (!orders) throw new Error("Limit orders are not set up on the network yet.");
      if (!account) throw new NoWalletError();
      const owner = account;
      const pair = hiddenPair(plan.sell.confidentialAddress, plan.buy.confidentialAddress);
      const [amountA, amountB] = sideAmounts(pair.sellsA, plan.amount);
      const [sealed] = await Promise.all([
        encrypt({
          values: [
            { type: "euint64" as const, value: amountA },
            { type: "euint64" as const, value: amountB },
            { type: "ebool" as const, value: pair.sellsA },
            { type: "euint64" as const, value: limitForPair(pair.sellsA, plan.rate) },
          ],
          contractAddress: orders,
          userAddress: owner,
        }),
        letJobMove(config, report, { owner, job: orders, tokens: [pair.tokenA, pair.tokenB] }),
      ]);
      const [handleA, handleB, sellsA, limitPrice] = sealed.encryptedValues;
      if (!handleA || !handleB || !sellsA || !limitPrice) {
        throw new Error("The order could not be hidden.");
      }
      const checked = {
        address: orders,
        abi: tintLimitOrdersAbi,
        functionName: "create",
        args: [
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
        ],
        account: owner,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
      await landed(config, report, hash);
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
}
