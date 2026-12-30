"use client";

import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Address, zeroAddress } from "viem";
import { appTokens } from "@/config/tokens";
import { type Activity, toActivity } from "@/lib/activity";
import { fetchActivityLogs } from "@/lib/activity-logs";
import { loadActivity, mergeActivity, saveActivity } from "@/lib/activity-store";

const REFRESH_MS = 120_000;
const ACTIVITY_KEY = ["activity"] as const;

function activityQuery(user: Address) {
  return queryOptions({
    queryKey: [...ACTIVITY_KEY, user.toLowerCase()],
    queryFn: async () =>
      mergeActivity(
        loadActivity(user, appTokens),
        toActivity(await fetchActivityLogs(user), appTokens)
      ),
    refetchInterval: REFRESH_MS,
    staleTime: REFRESH_MS,
    placeholderData: undefined,
  });
}

export type RecentActivity =
  | { status: "loading" }
  | { status: "ready"; entries: Activity[]; checkedAt: number }
  | { status: "failed"; retry: () => void };

export function useRecentActivity(user: Address | null): RecentActivity {
  const query = useQuery({ ...activityQuery(user ?? zeroAddress), enabled: user !== null });
  if (query.data) {
    return {
      status: "ready",
      entries: query.data,
      checkedAt: Math.floor(query.dataUpdatedAt / 1000),
    };
  }
  if (query.isError) return { status: "failed", retry: () => void query.refetch() };
  return { status: "loading" };
}

export function useRefreshActivity() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ACTIVITY_KEY });
}

export function useRecordActivity() {
  const refresh = useRefreshActivity();
  return async (user: Address, entry: Activity) => {
    saveActivity(user, entry, appTokens);
    await refresh();
  };
}
