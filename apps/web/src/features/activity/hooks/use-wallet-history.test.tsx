import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWalletHistory } from "./use-wallet-history";

const USER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const RECORD = {
  hash: `0x${"a".repeat(64)}`,
  time: 10,
  from: USER,
  to: null,
  value: "5",
  kind: "coin",
};

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return Wrapper;
}

describe("useWalletHistory", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks nothing without a wallet", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useWalletHistory(null), { wrapper: wrapper() });
    expect(result.current.status).toBe("loading");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads the wallet's records from our server", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({ status: "ready", records: [RECORD] })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useWalletHistory(USER), { wrapper: wrapper() });
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current).toEqual({ status: "ready", records: [RECORD] }));
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`/api/wallet-history?address=${USER}`);
  });

  it("says unavailable when the server has no history to give, or answers strangely", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ status: "unavailable", reason: "no-key" }, { status: 503 }))
    );
    const first = renderHook(() => useWalletHistory(USER), { wrapper: wrapper() });
    await waitFor(() => expect(first.result.current.status).toBe("unavailable"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ status: "ready", records: [{ hash: "nope" }] }))
    );
    const second = renderHook(() => useWalletHistory(USER), { wrapper: wrapper() });
    await waitFor(() => expect(second.result.current.status).toBe("unavailable"));
  });
});
