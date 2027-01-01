"use client";

import { useQueryClient } from "@tanstack/react-query";
import { bscTestnetDeployment, tintPlansAbi } from "@tintswap/contracts";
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
import { hiddenPair, sideAmounts } from "../lib/terms";
import { landed, letJobMove, networkFees } from "../lib/wallet-steps";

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
  const batch = useWalletBatch();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;

  const action = useAction({
    id: "plan-create",
    working: ordersCopy.plan.creating,
    confirmInWallet: ordersCopy.confirmInWallet,
    done: ordersCopy.plan.created,
    run: async (report, plan: PlanSetup, mode: ConfirmMode = "auto"): Promise<Hash> => {
      const plans = bscTestnetDeployment.plans;
      if (!plans) throw new Error("Scheduled buys are not set up on the network yet.");
      if (!account) throw new NoWalletError();
      const owner = account;
      const pair = hiddenPair(plan.sell.confidentialAddress, plan.buy.confidentialAddress);
      const [amountA, amountB] = sideAmounts(pair.sellsA, plan.budget);
      const sealing = encrypt({
        values: [
          { type: "euint64" as const, value: amountA },
          { type: "euint64" as const, value: amountB },
          { type: "ebool" as const, value: pair.sellsA },
          { type: "euint64" as const, value: plan.amountPerRun },
        ],
        contractAddress: plans,
        userAddress: owner,
      });
      const createArgs = (sealed: Awaited<typeof sealing>) => {
        const [handleA, handleB, sellsA, amountPerRun] = sealed.encryptedValues;
        if (!handleA || !handleB || !sellsA || !amountPerRun) {
          throw new Error("The plan could not be hidden.");
        }
        return [
          {
            tokenA: pair.tokenA,
            tokenB: pair.tokenB,
            interval: plan.interval,
            endsAt: plan.endsAt,
            amountA: handleA,
            amountB: handleB,
            sellsA,
            amountPerRun,
            proof: sealed.inputProof,
          },
        ] as const;
      };
      let hash: Hash;
      if (batch.willBatch(mode)) {
        const [sealed, missing] = await Promise.all([
          sealing,
          missingOperators(config, { owner, spender: plans, tokens: [pair.tokenA, pair.tokenB] }),
        ]);
        ({ hash } = await batch.sendBatch(
          [
            ...missing.map((token) => operatorCall(token, plans)),
            {
              to: plans,
              data: encodeFunctionData({
                abi: tintPlansAbi,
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
          letJobMove(config, report, { owner, job: plans, tokens: [pair.tokenA, pair.tokenB] }),
        ]);
        const checked = {
          address: plans,
          abi: tintPlansAbi,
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

  return { ...action, offerSteps: batch.offerSteps };
}
