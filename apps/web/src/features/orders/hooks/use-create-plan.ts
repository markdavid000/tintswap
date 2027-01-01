"use client";

import { useQueryClient } from "@tanstack/react-query";
import { bscTestnetDeployment, confidentialTokenAbi, tintPlansAbi } from "@tintswap/contracts";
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
import { encodePlanTerms } from "../lib/terms";
import { landed, networkFees } from "../lib/wallet-steps";

const PLAN_ERRORS = tintPlansAbi.filter((item) => item.type === "error");

export interface PlanSetup {
  sell: AppToken;
  buy: AppToken;
  budget: bigint;
  amountPerRun: bigint;
  interval: bigint;
  endsAt: bigint;
}

export function useCreatePlan(onDone?: (hash: Hash) => void) {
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
    id: "plan-create",
    working: ordersCopy.plan.creating,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.plan.created,
    run: async (report, plan: PlanSetup): Promise<Hash> => {
      const plans = bscTestnetDeployment.plans;
      if (!plans) throw new Error("Scheduled buys are not set up on the network yet.");
      if (!account) throw new NoWalletError();
      const owner = account;
      const [budget, perRun] = await Promise.all([
        encrypt({
          values: [{ type: "euint64" as const, value: plan.budget }],
          contractAddress: plan.sell.confidentialAddress,
          userAddress: owner,
        }),
        encrypt({
          values: [{ type: "euint64" as const, value: plan.amountPerRun }],
          contractAddress: plans,
          userAddress: owner,
        }),
      ]);
      const [budgetHandle] = budget.encryptedValues;
      const [perRunHandle] = perRun.encryptedValues;
      if (!budgetHandle || !perRunHandle) throw new Error("The plan could not be hidden.");
      const data = encodePlanTerms({
        tokenOut: plan.buy.confidentialAddress,
        interval: plan.interval,
        endsAt: plan.endsAt,
        amountPerRun: perRunHandle,
        proof: perRun.inputProof,
      });
      const checked = {
        address: plan.sell.confidentialAddress,
        abi: [...confidentialTokenAbi, ...PLAN_ERRORS],
        functionName: "confidentialTransferAndCall",
        args: [plans, budgetHandle, budget.inputProof, data],
        account: owner,
        type: "eip1559",
      } as const;
      await simulateContract(config, checked);
      report("confirming");
      const hash = await writeContract(config, { ...checked, ...(await networkFees(config)) });
      await landed(config, report, hash);
      await Promise.all([
        refreshBalances([plan.sell]),
        queryClient.invalidateQueries({ queryKey: ["orders", "plans"] }),
        recordActivity(owner, {
          kind: "plan",
          step: "created",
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
