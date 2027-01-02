import { act, renderHook } from "@testing-library/react";
import type * as contracts from "@tintswap/contracts";
import { pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import type { ActivePlan } from "../types";
import { usePlanActions } from "./use-plan-actions";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Order tokens are missing.");

const { ACCOUNT, PLANS_ADDRESS, state } = vi.hoisted(() => ({
  ACCOUNT: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const,
  PLANS_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const,
  state: {
    orders: null as `0x${string}` | null,
    read: vi.fn(),
    simulate: vi.fn(),
    write: vi.fn(),
    wait: vi.fn(),
    fetch: vi.fn(),
    invalidate: vi.fn(async () => undefined),
    refresh: vi.fn(async () => undefined),
    record: vi.fn(async () => undefined),
    error: vi.fn(),
  },
}));

vi.mock("@tintswap/contracts", async (original) => {
  const real = await original<typeof contracts>();
  return {
    ...real,
    bscTestnetDeployment: {
      ...real.bscTestnetDeployment,
      get plans() {
        return state.orders;
      },
    },
  };
});
vi.mock("wagmi", () => ({
  useConfig: () => ({}),
  useConnection: () => ({ status: "connected", address: ACCOUNT, chainId: 97 }),
}));
vi.mock("wagmi/actions", () => ({
  readContract: state.read,
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: async () => ({ maxFeePerGas: 5n, maxPriorityFeePerGas: 1n }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: state.invalidate }),
}));
vi.mock("@/hooks/use-refresh-hidden-balances", () => ({
  useRefreshHiddenBalances: () => state.refresh,
}));
vi.mock("@/hooks/use-recent-activity", () => ({ useRecordActivity: () => state.record }));
vi.mock("@/lib/notify", () => ({
  notify: {
    loading: vi.fn(),
    success: vi.fn(),
    error: state.error,
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));

const ORDER: ActivePlan = {
  id: 7n,
  tokenA: usdt,
  tokenB: btc,
  sellsA: pad("0x03"),
  interval: 86_400n,
  nextRunAt: 1_800_000_000n,
  endsAt: 1_800_302_400n,
  amountPerRun: pad("0x01"),
  budgetLeft: pad("0x02"),
};

describe("usePlanActions", () => {
  beforeEach(() => {
    state.orders = PLANS_ADDRESS;
    state.read.mockReset().mockResolvedValue(9n);
    state.simulate.mockReset().mockResolvedValue({});
    state.write.mockReset().mockResolvedValue("0xbeef");
    state.wait.mockReset().mockResolvedValue({ status: "success", logs: [] });
    state.fetch
      .mockReset()
      .mockResolvedValue({ ok: true, json: async () => ({ updates: ["0x55"] }) });
    vi.stubGlobal("fetch", state.fetch);
    state.record.mockClear();
    state.refresh.mockClear();
    state.error.mockClear();
  });

  it("runs the due buy with fresh signed prices and sends no fee", async () => {
    const { result } = renderHook(() => usePlanActions(ORDER));
    await act(async () => result.current.runNow.start());
    const btcFeed = btc.price.kind === "signed" ? btc.price.feedId : 0;
    expect(String(state.fetch.mock.calls[0]?.[0])).toBe(`/api/prices?ids=${btcFeed}`);
    expect(state.read).not.toHaveBeenCalledWith(
      {},
      expect.objectContaining({ functionName: "pythUpdateFee" })
    );
    expect(state.write.mock.calls[0]?.[1]).not.toHaveProperty("value");
    expect(state.write.mock.calls[0]?.[1]).toMatchObject({
      address: PLANS_ADDRESS,
      functionName: "run",
      args: [7n, ["0x55"]],
      account: ACCOUNT,
    });
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({ kind: "plan", step: "ran", tokens: [usdt, btc] })
    );
  });

  it("stops the plan and refreshes both balances", async () => {
    const { result } = renderHook(() => usePlanActions(ORDER));
    await act(async () => result.current.cancel.start());
    expect(state.write.mock.calls[0]?.[1]).toMatchObject({
      address: PLANS_ADDRESS,
      functionName: "cancel",
      args: [7n],
    });
    expect(state.refresh).toHaveBeenCalledWith([usdt, btc]);
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({ kind: "plan", step: "cancelled" })
    );
  });

  it("shows an error and records nothing when the price service fails", async () => {
    state.fetch.mockResolvedValue({ ok: false, status: 502, json: async () => ({}) });
    const { result } = renderHook(() => usePlanActions(ORDER));
    await act(async () => result.current.runNow.start());
    await vi.waitFor(() => expect(result.current.runNow.status.kind).toBe("failed"));
    expect(state.write).not.toHaveBeenCalled();
    expect(state.record).not.toHaveBeenCalled();
  });

  it("refuses to act before scheduled buys are set up", async () => {
    state.orders = null;
    const { result } = renderHook(() => usePlanActions(ORDER));
    await act(async () => result.current.cancel.start());
    expect(state.write).not.toHaveBeenCalled();
  });
});
