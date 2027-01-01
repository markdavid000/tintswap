import { QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type WalletAccountListener, type ZamaRuntime, useZamaLoader } from "./use-zama-loader";

const { state } = vi.hoisted(() => ({
  state: { connection: { status: "disconnected" } as { status: string } },
}));

vi.mock("wagmi", () => ({ useConnection: () => state.connection }));

function fakeRuntime() {
  const listeners = new Set<WalletAccountListener>();
  const warm = vi.fn(async () => undefined);
  const dispose = vi.fn();
  const invalidateWalletLifecycleQueries = vi.fn();
  const runtime = {
    sdk: { permits: { warmTransportKeyPair: warm }, dispose },
    query: { invalidateWalletLifecycleQueries },
    watchAccount: (listener: WalletAccountListener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } as unknown as ZamaRuntime;
  return { runtime, listeners, warm, dispose, invalidateWalletLifecycleQueries };
}

describe("useZamaLoader", () => {
  beforeEach(() => {
    state.connection = { status: "disconnected" };
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("stays idle and loads nothing until a wallet connects", async () => {
    const create = vi.fn(async () => fakeRuntime().runtime);
    const { result } = renderHook(() => useZamaLoader(create, new QueryClient()));
    expect(result.current.status).toBe("idle");
    expect(result.current.runtime).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(create).not.toHaveBeenCalled();
  });

  it("shows loading while the tools download, then ready, once a wallet connects", async () => {
    const fake = fakeRuntime();
    let finish: (runtime: ZamaRuntime) => void = () => undefined;
    const create = vi.fn(
      () =>
        new Promise<ZamaRuntime>((resolve) => {
          finish = resolve;
        })
    );
    state.connection = { status: "connected" };
    const { result } = renderHook(() => useZamaLoader(create, new QueryClient()));
    await waitFor(() => expect(result.current.status).toBe("loading"));
    expect(result.current.runtime).toBeNull();
    act(() => finish(fake.runtime));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.runtime).toBe(fake.runtime);
    expect(create).toHaveBeenCalledTimes(1);
    expect(fake.warm).toHaveBeenCalled();
  });

  it("loads on demand for an action even without a wallet, and only once", async () => {
    const fake = fakeRuntime();
    const create = vi.fn(async () => fake.runtime);
    const { result } = renderHook(() => useZamaLoader(create, new QueryClient()));
    let first: Promise<ZamaRuntime> = Promise.resolve(fake.runtime);
    let second: Promise<ZamaRuntime> = Promise.resolve(fake.runtime);
    act(() => {
      first = result.current.load();
      second = result.current.load();
    });
    await expect(first).resolves.toBe(fake.runtime);
    await expect(second).resolves.toBe(fake.runtime);
    expect(create).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.status).toBe("ready"));
  });

  it("reports a failed download and tries again on the next request", async () => {
    const fake = fakeRuntime();
    const create = vi
      .fn<() => Promise<ZamaRuntime>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(fake.runtime);
    state.connection = { status: "connected" };
    const { result } = renderHook(() => useZamaLoader(create, new QueryClient()));
    await waitFor(() => expect(result.current.status).toBe("failed"));
    expect(result.current.error?.message).toBe("offline");
    let again: Promise<ZamaRuntime> = Promise.resolve(fake.runtime);
    act(() => {
      again = result.current.load();
    });
    await expect(again).resolves.toBe(fake.runtime);
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.error).toBeNull();
  });

  it("clears the last wallet's reveals when the wallet changes, and closes the tools on unmount", async () => {
    const fake = fakeRuntime();
    const client = new QueryClient();
    state.connection = { status: "connected" };
    const { result, unmount } = renderHook(() => useZamaLoader(async () => fake.runtime, client));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    for (const listener of fake.listeners) listener({ previous: undefined });
    expect(fake.invalidateWalletLifecycleQueries).not.toHaveBeenCalled();
    for (const listener of fake.listeners) {
      listener({
        previous: { address: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77", chainId: 97 },
      });
    }
    expect(fake.invalidateWalletLifecycleQueries).toHaveBeenCalledWith(client);
    unmount();
    expect(fake.dispose).toHaveBeenCalled();
    expect(fake.listeners.size).toBe(0);
  });
});
