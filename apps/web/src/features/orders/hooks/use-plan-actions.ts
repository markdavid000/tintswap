"use client";

import { useQueryClient } from "@tanstack/react-query";
import { bscTestnetDeployment, tintPlansAbi } from "@tintswap/contracts";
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
import type { ActivePlan } from "../types";

function plansAddress() {
  const plans = bscTestnetDeployment.plans;
  if (!plans) throw new Error("Scheduled buys are not set up on the network yet.");
  return plans;
}

export function usePlanActions(plan: ActivePlan) {
  const config = useConfig();
  const connection = useConnection();
  const queryClient = useQueryClient();
  const refreshBalances = useRefreshHiddenBalances();
  const recordActivity = useRecordActivity();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  async function finish(step: "ran" | "cancelled", hash: `0x${string}`) {
    if (!account) return;
    await Promise.all([
      refreshBalances([plan.sell, plan.buy]),
      queryClient.invalidateQueries({ queryKey: ["orders"] }),
      recordActivity(account, {
        kind: "plan",
        step,
        hash,
        time: Math.floor(Date.now() / 1000),
        tokens: [plan.sell, plan.buy],
      }),
    ]);
  }

  const runNow = useAction({
    id: `plan-run-${plan.id}`,
    working: ordersCopy.plan.running,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.plan.ran,
    run: async (report) => {
      if (!account) throw new NoWalletError();
      const plans = plansAddress();
      const updates = await freshUpdates([plan.sell, plan.buy]);
      const value = await updateFee(config, updates);
      const checked = {
        address: plans,
        abi: tintPlansAbi,
        functionName: "run",
        args: [plan.id, updates],
        value,
        account,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
      await landed(config, report, hash);
      await finish("ran", hash);
    },
  });

  const cancel = useAction({
    id: `plan-cancel-${plan.id}`,
    working: ordersCopy.plan.stopping,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.plan.stopped(plan.sell.symbol),
    run: async (report) => {
      if (!account) throw new NoWalletError();
      const checked = {
        address: plansAddress(),
        abi: tintPlansAbi,
        functionName: "cancel",
        args: [plan.id],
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

  return { runNow, cancel };
}
