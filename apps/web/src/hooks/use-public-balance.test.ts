import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { toHiddenUnits, toPublicUnits, usePublicBalance } from "./use-public-balance";

const btc = findToken("BTC");
const bnb = findToken("BNB");
if (!btc || !bnb) throw new Error("Tokens are missing.");

const state = vi.hoisted(() => ({
  connection: {
    status: "connected",
    address: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77",
    chainId: 97,
  } as {
    status: string;
    address?: string;
    chainId?: number;
  },
  coin: {} as { data?: { value: bigint }; isError?: boolean; isPlaceholderData?: boolean },
  erc20: {} as { data?: bigint; isError?: boolean; isPlaceholderData?: boolean },
  refetch: vi.fn(),
}));

vi.mock("wagmi", () => ({
  useConnection: () => state.connection,
  useBalance: () => ({ ...state.coin, refetch: state.refetch }),
  useReadContract: () => ({ ...state.erc20, refetch: state.refetch }),
}));

describe("usePublicBalance", () => {
  beforeEach(() => {
    state.connection = {
      status: "connected",
      address: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77",
      chainId: 97,
    };
    state.coin = {};
    state.erc20 = {};
    state.refetch.mockReset();
  });

  it("reads a token balance in hidden units, rounded down", () => {
    state.erc20 = { data: 123_456_789n };
    const { result } = renderHook(() => usePublicBalance(btc));
    expect(result.current).toEqual({ status: "ready", amount: 1_234_567n });
  });

  it("reads plain BNB for BNB", () => {
    state.coin = { data: { value: 10n ** 16n } };
    const { result } = renderHook(() => usePublicBalance(bnb));
    expect(result.current).toEqual({ status: "ready", amount: 10_000n });
  });

  it("treats the previous token's answer as still loading", () => {
    state.erc20 = { data: 5n, isPlaceholderData: true };
    const { result } = renderHook(() => usePublicBalance(btc));
    expect(result.current).toEqual({ status: "loading" });
  });

  it("offers a retry when the read fails", () => {
    state.erc20 = { isError: true };
    const { result } = renderHook(() => usePublicBalance(btc));
    if (result.current.status !== "failed") throw new Error("expected failed");
    result.current.retry();
    expect(state.refetch).toHaveBeenCalled();
  });

  it("shows nothing without a wallet on the right network", () => {
    state.connection = { status: "connected", address: "0x1", chainId: 1 };
    const { result } = renderHook(() => usePublicBalance(btc));
    expect(result.current).toEqual({ status: "none" });
  });

  it("converts between visible and hidden units", () => {
    expect(toPublicUnits(btc, 5n)).toBe(500n);
    expect(toHiddenUnits(btc, 599n)).toBe(5n);
  });
});
