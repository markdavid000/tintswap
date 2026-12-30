import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useRecentActivity, useRecordActivity, useRefreshActivity } from "./use-recent-activity";

const logs = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@/lib/activity-logs", () => ({ fetchActivityLogs: logs.fetch }));

const USER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return Wrapper;
}

describe("useRecentActivity", () => {
  it("keeps what I did in this browser and merges it with the network's history", async () => {
    window.localStorage.clear();
    const usdt = findToken("USDT");
    const btc = findToken("BTC");
    if (!usdt || !btc) throw new Error("tokens missing");
    logs.fetch.mockResolvedValue([]);
    const { result } = renderHook(
      () => ({ activity: useRecentActivity(USER), record: useRecordActivity() }),
      { wrapper: wrapper() }
    );
    await waitFor(() => expect(result.current.activity.status).toBe("ready"));
    const swap = {
      kind: "swap" as const,
      hash: `0x${"9".repeat(64)}` as const,
      time: 50,
      tokens: [usdt, btc] as [typeof usdt, typeof btc],
    };
    await result.current.record(USER, swap);
    await waitFor(() =>
      expect(result.current.activity).toMatchObject({ status: "ready", entries: [swap] })
    );
    window.localStorage.setItem(`tintswap:activity:${USER.toLowerCase()}`, '[{"kind":"swap"}]');
    await result.current.record(USER, swap);
    await waitFor(() =>
      expect(result.current.activity).toMatchObject({ status: "ready", entries: [swap] })
    );
    window.localStorage.clear();
  });

  it("loads, then shows the wallet's activity, and reloads when asked", async () => {
    logs.fetch.mockResolvedValue([]);
    const { result } = renderHook(
      () => ({ activity: useRecentActivity(USER), refresh: useRefreshActivity() }),
      { wrapper: wrapper() }
    );
    expect(result.current.activity.status).toBe("loading");
    await waitFor(() =>
      expect(result.current.activity).toMatchObject({ status: "ready", entries: [] })
    );
    expect(logs.fetch).toHaveBeenCalledWith(USER);
    await result.current.refresh();
    expect(logs.fetch).toHaveBeenCalledTimes(2);
  });

  it("offers a retry when the history can't be read", async () => {
    logs.fetch.mockRejectedValueOnce(new Error("limit")).mockResolvedValueOnce([]);
    const { result } = renderHook(() => useRecentActivity(USER), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.status).toBe("failed"));
    if (result.current.status !== "failed") throw new Error("not failed");
    result.current.retry();
    await waitFor(() => expect(result.current.status).toBe("ready"));
  });
});
