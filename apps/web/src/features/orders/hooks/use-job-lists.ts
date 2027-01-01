"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { bscTestnetDeployment } from "@tintswap/contracts";
import { type Address, zeroAddress } from "viem";
import { useConfig, useConnection } from "wagmi";
import { appChain } from "@/config/chain";
import { useWalletChecking } from "@/hooks/use-wallet-checking";
import { activePlansQuery, openOrdersQuery, planRunsQuery } from "../queries";
import type { ActivePlan, ListState, OpenOrder, PlanRun } from "../types";

export type JobList<T> = { status: "no-wallet" } | ListState<T>;

export function listCount<T>(list: JobList<T>): number {
  return list.status === "ready" ? list.items.length : 0;
}

function useOwner() {
  const connection = useConnection();
  return connection.status === "connected" && connection.chainId === appChain.id
    ? connection.address
    : undefined;
}

function toList<T>(query: {
  data: T[] | undefined;
  isError: boolean;
  refetch: () => unknown;
}): ListState<T> {
  if (query.data) return { status: "ready", items: query.data };
  if (query.isError) return { status: "failed", retry: () => void query.refetch() };
  return { status: "loading" };
}

export function useOpenOrders(): JobList<OpenOrder> {
  const config = useConfig();
  const owner = useOwner();
  const checking = useWalletChecking();
  const orders = bscTestnetDeployment.limitOrders;
  const query = useQuery({
    ...openOrdersQuery(config, orders ?? zeroAddress, owner ?? zeroAddress),
    enabled: orders !== null && owner !== undefined,
    placeholderData: keepPreviousData,
  });
  if (orders && checking) return { status: "loading" };
  if (!owner || !orders) return { status: "no-wallet" };
  return toList(query);
}

export function useActivePlans(): JobList<ActivePlan> {
  const config = useConfig();
  const owner = useOwner();
  const checking = useWalletChecking();
  const plans = bscTestnetDeployment.plans;
  const query = useQuery({
    ...activePlansQuery(config, plans ?? zeroAddress, owner ?? zeroAddress),
    enabled: plans !== null && owner !== undefined,
    placeholderData: keepPreviousData,
  });
  if (plans && checking) return { status: "loading" };
  if (!owner || !plans) return { status: "no-wallet" };
  return toList(query);
}

export function usePlanRuns(ids: readonly bigint[]): Record<string, PlanRun[]> | null {
  const plans = bscTestnetDeployment.plans;
  const query = useQuery({
    ...planRunsQuery(plans ?? zeroAddress, ids),
    enabled: plans !== null && ids.length > 0,
  });
  return query.data ?? null;
}

export function useJobAddress(job: "limit" | "plans"): Address | null {
  return job === "limit" ? bscTestnetDeployment.limitOrders : bscTestnetDeployment.plans;
}
