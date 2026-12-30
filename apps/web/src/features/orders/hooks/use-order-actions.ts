"use client";

import { useQueryClient } from "@tanstack/react-query";
import { bscTestnetDeployment, tintLimitOrdersAbi } from "@tintswap/contracts";
import { useConfig, useConnection } from "wagmi";
import { simulateContract, writeContract } from "wagmi/actions";
import { appChain } from "@/config/chain";
import { useAction } from "@/hooks/use-action";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { NoWalletError } from "@/lib/errors";
import { freshUpdates } from "@/lib/price-updates";
import { ordersCopy } from "../copy";
import { landed, networkFees, updateFee } from "../lib/wallet-steps";
import type { OpenOrder } from "../types";

function ordersAddress() {
  const orders = bscTestnetDeployment.limitOrders;
  if (!orders) throw new Error("Limit orders are not set up on the network yet.");
  return orders;
}

export function useOrderActions(order: OpenOrder) {
  const config = useConfig();
  const connection = useConnection();
  const queryClient = useQueryClient();
  const refreshBalances = useRefreshHiddenBalances();
  const recordActivity = useRecordActivity();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  async function finish(step: "tried" | "cancelled", hash: `0x${string}`) {
    if (!account) return;
    await Promise.all([
      refreshBalances([order.sell, order.buy]),
      queryClient.invalidateQueries({ queryKey: ["orders", "limit"] }),
      recordActivity(account, {
        kind: "limit",
        step,
        hash,
        time: Math.floor(Date.now() / 1000),
        tokens: [order.sell, order.buy],
      }),
    ]);
  }

  const tryNow = useAction({
    id: `limit-try-${order.id}`,
    working: ordersCopy.limit.trying,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.limit.tried,
    run: async (report) => {
      if (!account) throw new NoWalletError();
      const orders = ordersAddress();
      const updates = await freshUpdates([order.sell, order.buy]);
      const value = await updateFee(config, updates);
      const checked = {
        address: orders,
        abi: tintLimitOrdersAbi,
        functionName: "tryFill",
        args: [order.id, updates],
        value,
        account,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
      await landed(config, report, hash);
      await finish("tried", hash);
    },
  });

  const cancel = useAction({
    id: `limit-cancel-${order.id}`,
    working: ordersCopy.limit.closing,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.limit.closed(order.sell.symbol),
    run: async (report) => {
      if (!account) throw new NoWalletError();
      const checked = {
        address: ordersAddress(),
        abi: tintLimitOrdersAbi,
        functionName: "cancel",
        args: [order.id],
        account,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
      await landed(config, report, hash);
      await finish("cancelled", hash);
    },
  });

  return { tryNow, cancel };
}
