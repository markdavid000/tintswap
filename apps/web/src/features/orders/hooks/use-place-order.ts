"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  bscTestnetDeployment,
  confidentialTokenAbi,
  tintLimitOrdersAbi,
} from "@tintswap/contracts";
import { useEncrypt } from "@zama-fhe/react-sdk";
import type { Hash } from "viem";
import { useConfig, useConnection } from "wagmi";
import { simulateContract, writeContract } from "wagmi/actions";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import { useAction } from "@/hooks/use-action";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { NoWalletError } from "@/lib/errors";
import { ordersCopy } from "../copy";
import { encodeOrderTerms } from "../lib/terms";
import { landed, networkFees } from "../lib/wallet-steps";
import type { OrderSide } from "../types";

const ORDER_ERRORS = tintLimitOrdersAbi.filter((item) => item.type === "error");

export interface OrderPlan {
  sell: AppToken;
  buy: AppToken;
  side: OrderSide;
  amount: bigint;
  limitPrice: bigint;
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
      const [amount, limit] = await Promise.all([
        encrypt({
          values: [{ type: "euint64" as const, value: plan.amount }],
          contractAddress: plan.sell.confidentialAddress,
          userAddress: owner,
        }),
        encrypt({
          values: [{ type: "euint64" as const, value: plan.limitPrice }],
          contractAddress: orders,
          userAddress: owner,
        }),
      ]);
      const [amountHandle] = amount.encryptedValues;
      const [limitHandle] = limit.encryptedValues;
      if (!amountHandle || !limitHandle) throw new Error("The order could not be hidden.");
      const data = encodeOrderTerms({
        limitPrice: limitHandle,
        tokenOut: plan.buy.confidentialAddress,
        expiresAt: plan.expiresAt,
        side: plan.side,
        proof: limit.inputProof,
      });
      const checked = {
        address: plan.sell.confidentialAddress,
        abi: [...confidentialTokenAbi, ...ORDER_ERRORS],
        functionName: "confidentialTransferAndCall",
        args: [orders, amountHandle, amount.inputProof, data],
        account: owner,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
      await landed(config, report, hash);
      await Promise.all([
        refreshBalances([plan.sell]),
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
