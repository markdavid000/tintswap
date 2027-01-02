import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { LivePricesState } from "@/hooks/use-live-prices";
import type { PublicBalances } from "@/hooks/use-public-balances";
import { useHoldings } from "./use-holdings";

const state = vi.hoisted(() => ({
  visible: { status: "loading" } as PublicBalances,
  hidden: { status: "loading" } as HiddenBalances,
  prices: { status: "loading" } as LivePricesState,
  currency: "USD" as "USD" | "EUR",
}));

vi.mock("@/hooks/use-public-balances", () => ({ usePublicBalances: () => state.visible }));
vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => state.hidden }));
vi.mock("@/hooks/use-live-prices", () => ({ useLivePrices: () => state.prices }));
vi.mock("@/hooks/use-local-currency", () => ({
  useLocalCurrency: () => ({ currency: state.currency, setCurrency: vi.fn() }),
}));

describe("useHoldings", () => {
  beforeEach(() => {
    state.visible = { status: "ready", amounts: new Map([["USDT", 2_000_000n]]) };
    state.hidden = { status: "empty" };
    state.prices = {
      status: "ready",
      prices: new Map(),
      confidence: new Map(),
      closed: new Set<string>(),
    };
    state.currency = "USD";
  });

  it("waits for balances and prices", () => {
    state.prices = { status: "loading" };
    expect(renderHook(() => useHoldings()).result.current.status).toBe("loading");
    state.prices = {
      status: "ready",
      prices: new Map(),
      confidence: new Map(),
      closed: new Set<string>(),
    };
    state.hidden = { status: "loading" };
    expect(renderHook(() => useHoldings()).result.current.status).toBe("loading");
  });

  it("retries every read that failed", () => {
    const visibleRetry = vi.fn();
    const pricesRetry = vi.fn();
    state.visible = { status: "failed", retry: visibleRetry };
    state.prices = { status: "failed", retry: pricesRetry };
    const { result } = renderHook(() => useHoldings());
    if (result.current.status !== "failed") throw new Error("Expected a failure");
    result.current.retry();
    expect(visibleRetry).toHaveBeenCalledOnce();
    expect(pricesRetry).toHaveBeenCalledOnce();
  });

  it("totals visible balances in the chosen currency symbol", () => {
    const { result } = renderHook(() => useHoldings());
    if (result.current.status !== "ready") throw new Error("Expected ready");
    expect(result.current.holdings.total).toBe(2_00000000n);
    expect(result.current.symbol).toBe("$");
    expect(result.current.sealed).toBeNull();
  });

  it("treats an empty wallet as zero everywhere", () => {
    state.visible = { status: "empty" };
    const { result } = renderHook(() => useHoldings());
    if (result.current.status !== "ready") throw new Error("Expected ready");
    expect(result.current.holdings.held).toEqual([]);
    expect(result.current.holdings.total).toBe(0n);
  });

  it("offers a reveal while hidden balances stay sealed", () => {
    const reveal = vi.fn();
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal, revealing: false };
    const { result } = renderHook(() => useHoldings());
    if (result.current.status !== "ready") throw new Error("Expected ready");
    expect(result.current.sealed).toEqual({ reveal, revealing: false });
    expect(result.current.holdings.total).toBe(2_00000000n);
  });
});
