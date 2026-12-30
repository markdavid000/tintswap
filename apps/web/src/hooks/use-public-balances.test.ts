import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appTokens } from "@/config/tokens";
import { usePublicBalances } from "./use-public-balances";

const others = appTokens.filter((token) => token.key !== "BNB");

const state = vi.hoisted(() => ({
  chainId: 97,
  reads: {} as {
    data?: { status: "success" | "failure"; result?: bigint }[];
    isError?: boolean;
    isPlaceholderData?: boolean;
  },
  coin: {} as { data?: { value: bigint }; isError?: boolean; isPlaceholderData?: boolean },
  refetch: vi.fn(),
}));

vi.mock("wagmi", () => ({
  useConnection: () => ({
    status: "connected",
    address: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77",
    chainId: state.chainId,
  }),
  useReadContracts: () => ({ ...state.reads, refetch: state.refetch }),
  useBalance: () => ({ ...state.coin, refetch: state.refetch }),
}));

function zeros() {
  return others.map(() => ({ status: "success" as const, result: 0n }));
}

describe("usePublicBalances", () => {
  beforeEach(() => {
    state.chainId = 97;
    state.reads = { data: zeros() };
    state.coin = { data: { value: 0n } };
    state.refetch.mockReset();
  });

  it("reads every visible balance in hidden units, BNB included", () => {
    const data = zeros();
    const btcIndex = others.findIndex((token) => token.key === "BTC");
    data[btcIndex] = { status: "success", result: 150_000_000n };
    state.reads = { data };
    state.coin = { data: { value: 2n * 10n ** 16n } };
    const { result } = renderHook(() => usePublicBalances());
    if (result.current.status !== "ready") throw new Error("expected ready");
    expect(result.current.amounts.get("BTC")).toBe(1_500_000n);
    expect(result.current.amounts.get("BNB")).toBe(20_000n);
  });

  it("says empty when every balance is zero", () => {
    const { result } = renderHook(() => usePublicBalances());
    expect(result.current).toEqual({ status: "empty" });
  });

  it("waits while either read is loading or stale", () => {
    state.reads = { data: zeros(), isPlaceholderData: true };
    expect(renderHook(() => usePublicBalances()).result.current).toEqual({ status: "loading" });
    state.reads = { data: zeros() };
    state.coin = {};
    expect(renderHook(() => usePublicBalances()).result.current).toEqual({ status: "loading" });
  });

  it("offers a retry that reloads both reads when one fails", () => {
    state.reads = { isError: true };
    const { result } = renderHook(() => usePublicBalances());
    if (result.current.status !== "failed") throw new Error("expected failed");
    result.current.retry();
    expect(state.refetch).toHaveBeenCalledTimes(2);
  });

  it("shows nothing on the wrong network", () => {
    state.chainId = 1;
    expect(renderHook(() => usePublicBalances()).result.current).toEqual({ status: "none" });
  });
});
