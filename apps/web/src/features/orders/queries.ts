import { queryOptions } from "@tanstack/react-query";
import { tintLimitOrdersAbi, tintPlansAbi } from "@tintswap/contracts";
import { type Address, createPublicClient, http, isAddressEqual } from "viem";
import type { Config } from "wagmi";
import { readContract } from "wagmi/actions";
import { HISTORY_RPC_URL, HISTORY_SPAN, HISTORY_SPANS, appChain } from "@/config/chain";
import { type AppToken, appTokens } from "@/config/tokens";
import type { ActivePlan, OpenOrder, PlanRun } from "./types";

const REFRESH_MS = 30_000;
const RUNS_REFRESH_MS = 120_000;

const historyClient = createPublicClient({
  chain: appChain,
  transport: http(HISTORY_RPC_URL, { retryCount: 1 }),
});

function tokenAt(address: Address): AppToken | null {
  return appTokens.find((token) => isAddressEqual(token.confidentialAddress, address)) ?? null;
}

export function openOrdersQuery(config: Config, orders: Address, owner: Address) {
  return queryOptions({
    queryKey: ["orders", "limit", orders.toLowerCase(), owner.toLowerCase()],
    queryFn: async (): Promise<OpenOrder[]> => {
      const ids = await readContract(config, {
        address: orders,
        abi: tintLimitOrdersAbi,
        functionName: "openOrders",
      });
      const rows = await Promise.all(
        ids.map(async (id) => ({
          id,
          order: await readContract(config, {
            address: orders,
            abi: tintLimitOrdersAbi,
            functionName: "orderOf",
            args: [id],
          }),
        }))
      );
      return rows.flatMap(({ id, order }) => {
        const tokenA = tokenAt(order.tokenA);
        const tokenB = tokenAt(order.tokenB);
        if (!order.open || !isAddressEqual(order.owner, owner) || !tokenA || !tokenB) return [];
        return [
          {
            id,
            tokenA,
            tokenB,
            expiresAt: order.expiresAt,
            sellsA: order.sellsA,
            amount: order.amount,
            limitPrice: order.limitPrice,
            filled: order.filled,
          },
        ];
      });
    },
    refetchInterval: REFRESH_MS,
    staleTime: REFRESH_MS,
  });
}

export function activePlansQuery(config: Config, plans: Address, owner: Address) {
  return queryOptions({
    queryKey: ["orders", "plans", plans.toLowerCase(), owner.toLowerCase()],
    queryFn: async (): Promise<ActivePlan[]> => {
      const ids = await readContract(config, {
        address: plans,
        abi: tintPlansAbi,
        functionName: "activePlans",
      });
      const rows = await Promise.all(
        ids.map(async (id) => ({
          id,
          plan: await readContract(config, {
            address: plans,
            abi: tintPlansAbi,
            functionName: "planOf",
            args: [id],
          }),
        }))
      );
      return rows.flatMap(({ id, plan }) => {
        const tokenA = tokenAt(plan.tokenA);
        const tokenB = tokenAt(plan.tokenB);
        if (!plan.active || !isAddressEqual(plan.owner, owner) || !tokenA || !tokenB) return [];
        return [
          {
            id,
            tokenA,
            tokenB,
            sellsA: plan.sellsA,
            interval: plan.interval,
            nextRunAt: plan.nextRunAt,
            endsAt: plan.endsAt,
            amountPerRun: plan.amountPerRun,
            budgetLeft: plan.budgetLeft,
          },
        ];
      });
    },
    refetchInterval: REFRESH_MS,
    staleTime: REFRESH_MS,
  });
}

export function planRunsQuery(plans: Address, ids: readonly bigint[]) {
  return queryOptions({
    queryKey: ["orders", "plan-runs", plans.toLowerCase(), ids.map(String)],
    queryFn: async (): Promise<Record<string, PlanRun[]>> => {
      const latest = await historyClient.getBlockNumber();
      const spans = Array.from({ length: Number(HISTORY_SPANS) }, (_, index) => {
        const toBlock = latest - BigInt(index) * HISTORY_SPAN;
        const fromBlock = toBlock - HISTORY_SPAN + 1n;
        return { fromBlock: fromBlock > 0n ? fromBlock : 0n, toBlock };
      }).filter(({ toBlock }) => toBlock > 0n);
      const pages = await Promise.all(
        spans.map((span) =>
          historyClient.getContractEvents({
            address: plans,
            abi: tintPlansAbi,
            eventName: "PlanRan",
            args: { planId: [...ids] },
            ...span,
          })
        )
      );
      const runs: Record<string, PlanRun[]> = {};
      for (const event of pages.flat()) {
        const key = event.args.planId?.toString();
        const { paidA, paidB } = event.args;
        if (key === undefined || paidA === undefined || paidB === undefined) continue;
        runs[key] = [...(runs[key] ?? []), { hash: event.transactionHash, paidA, paidB }];
      }
      return runs;
    },
    enabled: ids.length > 0,
    refetchInterval: RUNS_REFRESH_MS,
    staleTime: RUNS_REFRESH_MS,
  });
}
