import { renderHook } from "@testing-library/react";
import { pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import type { SwapOutcome } from "./use-swap";
import { useSwapResult } from "./use-swap-result";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Swap tokens are missing.");

const PAID = pad("0xaa");
const REFUND = pad("0xbb");
const OUTCOME: SwapOutcome = {
  from: "hidden",
  sold: usdt,
  bought: btc,
  received: PAID,
  refunded: REFUND,
  receipt: "0xabc",
};

const state = vi.hoisted(() => ({
  permit: { status: "granted", grant: vi.fn(), granting: false, retry: vi.fn() } as {
    status: string;
    grant: () => void;
    granting: boolean;
    retry: () => void;
  },
  decrypted: {
    data: undefined as Record<string, bigint> | undefined,
    isError: false,
    refetch: vi.fn(),
  },
  inputs: null as null | { encryptedValue: string; contractAddress: string }[],
  enabled: undefined as boolean | undefined,
}));

vi.mock("@/hooks/use-reveal-permit", () => ({ useRevealPermit: () => state.permit }));
vi.mock("@zama-fhe/react-sdk", () => ({
  useDecryptValues: (
    inputs: { encryptedValue: string; contractAddress: string }[],
    options: { enabled?: boolean }
  ) => {
    state.inputs = inputs;
    state.enabled = options.enabled;
    return state.decrypted;
  },
}));

describe("useSwapResult", () => {
  beforeEach(() => {
    state.permit = { status: "granted", grant: vi.fn(), granting: false, retry: vi.fn() };
    state.decrypted = { data: undefined, isError: false, refetch: vi.fn() };
  });

  it("reveals what arrived and what came back, each against its own token", () => {
    renderHook(() => useSwapResult(OUTCOME));
    expect(state.inputs).toEqual([
      { encryptedValue: PAID, contractAddress: btc.confidentialAddress },
      { encryptedValue: REFUND, contractAddress: usdt.confidentialAddress },
    ]);
    expect(state.enabled).toBe(true);
  });

  it("reports a filled swap with the amount received", () => {
    state.decrypted = { data: { [PAID]: 412n, [REFUND]: 0n }, isError: false, refetch: vi.fn() };
    expect(renderHook(() => useSwapResult(OUTCOME)).result.current).toEqual({
      status: "filled",
      received: 412n,
    });
  });

  it("reports a swap the pool could not fill, with what came back", () => {
    state.decrypted = {
      data: { [PAID]: 0n, [REFUND]: 500_000_000n },
      isError: false,
      refetch: vi.fn(),
    };
    expect(renderHook(() => useSwapResult(OUTCOME)).result.current).toEqual({
      status: "returned",
      refunded: 500_000_000n,
    });
  });

  it("waits while revealing, stays hidden until allowed, and offers a retry on failure", () => {
    expect(renderHook(() => useSwapResult(OUTCOME)).result.current.status).toBe("loading");
    const grant = vi.fn();
    state.permit = { status: "needed", grant, granting: false, retry: vi.fn() };
    expect(renderHook(() => useSwapResult(OUTCOME)).result.current).toEqual({
      status: "sealed",
      reveal: grant,
      revealing: false,
    });
    expect(state.enabled).toBe(false);
    state.permit = { status: "granted", grant, granting: false, retry: vi.fn() };
    state.decrypted = { data: undefined, isError: true, refetch: vi.fn() };
    const failed = renderHook(() => useSwapResult(OUTCOME)).result.current;
    if (failed.status !== "failed") throw new Error("Expected a failure.");
    failed.retry();
    expect(state.decrypted.refetch).toHaveBeenCalledOnce();
  });

  it("is unreadable when the receipt held no payout", () => {
    expect(
      renderHook(() => useSwapResult({ ...OUTCOME, received: null })).result.current.status
    ).toBe("unreadable");
  });

  it("is nothing before a swap, and reads nothing", () => {
    expect(renderHook(() => useSwapResult(null)).result.current.status).toBe("none");
    expect(state.enabled).toBe(false);
  });
});
