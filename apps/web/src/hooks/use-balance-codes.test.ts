import { renderHook } from "@testing-library/react";
import { pad, zeroHash } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appTokens } from "@/config/tokens";
import { useBalanceCodes } from "./use-balance-codes";

const OWNER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const CODE = pad("0x30be0500");

const state = vi.hoisted(() => ({
  data: undefined as undefined | { status: string; result?: string }[],
  isError: false,
  isPlaceholderData: false,
  refetch: vi.fn(),
  args: null as null | { contracts: { args: string[] }[]; query: { enabled: boolean } },
}));

vi.mock("wagmi", () => ({
  useReadContracts: (args: { contracts: { args: string[] }[]; query: { enabled: boolean } }) => {
    state.args = args;
    return {
      data: state.data,
      isError: state.isError,
      isPlaceholderData: state.isPlaceholderData,
      refetch: state.refetch,
    };
  },
}));

describe("useBalanceCodes", () => {
  beforeEach(() => {
    state.data = undefined;
    state.isError = false;
    state.isPlaceholderData = false;
    state.refetch = vi.fn();
  });

  it("reads nothing without an account", () => {
    const { result } = renderHook(() => useBalanceCodes(null));
    expect(result.current).toEqual({ status: "none" });
    expect(state.args?.query.enabled).toBe(false);
  });

  it("loads, then keeps only the tokens the wallet holds, with their stored codes", () => {
    const { result, rerender } = renderHook(() => useBalanceCodes(OWNER));
    expect(result.current).toEqual({ status: "loading" });
    expect(state.args?.contracts[0]?.args).toEqual([OWNER]);
    state.data = appTokens.map((_token, index) => ({
      status: "success",
      result: index === 2 ? CODE : zeroHash,
    }));
    rerender();
    expect(result.current).toEqual({
      status: "ready",
      held: [{ token: appTokens[2], code: CODE }],
    });
  });

  it("offers a retry when the read fails", () => {
    state.isError = true;
    const { result, rerender } = renderHook(() => useBalanceCodes(OWNER));
    expect(result.current.status).toBe("failed");
    if (result.current.status === "failed") result.current.retry();
    expect(state.refetch).toHaveBeenCalled();
    state.isError = false;
    state.data = appTokens.map(() => ({ status: "failure" }));
    rerender();
    expect(result.current.status).toBe("failed");
  });
});
