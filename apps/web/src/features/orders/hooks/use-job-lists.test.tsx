import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type * as contracts from "@tintswap/contracts";
import type { ReactNode } from "react";
import { pad } from "viem";
import type * as viem from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useActivePlans, useJobAddress, useOpenOrders, usePlanRuns } from "./use-job-lists";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens are missing.");

const { ME, OTHER, JOB_ADDRESS, state } = vi.hoisted(() => ({
  ME: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const,
  OTHER: "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const,
  JOB_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const,
  state: {
    job: null as `0x${string}` | null,
    connection: { status: "connected", address: "", chainId: 97 } as {
      status: string;
      address?: string;
      chainId?: number;
    },
    read: vi.fn(),
    blockNumber: vi.fn(),
    events: vi.fn(),
  },
}));

vi.mock("@tintswap/contracts", async (original) => {
  const real = await original<typeof contracts>();
  return {
    ...real,
    bscTestnetDeployment: {
      ...real.bscTestnetDeployment,
      get limitOrders() {
        return state.job;
      },
      get plans() {
        return state.job;
      },
    },
  };
});
vi.mock("viem", async (original) => ({
  ...(await original<typeof viem>()),
  createPublicClient: () => ({
    getBlockNumber: state.blockNumber,
    getContractEvents: state.events,
  }),
}));
vi.mock("wagmi", () => ({ useConfig: () => ({}), useConnection: () => state.connection }));
vi.mock("wagmi/actions", () => ({ readContract: state.read }));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function order(owner: string, open = true) {
  return {
    owner,
    open,
    expiresAt: 100n,
    tokenA: usdt?.confidentialAddress,
    tokenB: btc?.confidentialAddress,
    sellsA: pad("0x06"),
    amount: pad("0x01"),
    limitPrice: pad("0x02"),
    filled: pad("0x03"),
  };
}

function plan(owner: string) {
  return {
    owner,
    tokenA: usdt?.confidentialAddress,
    tokenB: btc?.confidentialAddress,
    interval: 3_600n,
    nextRunAt: 50n,
    endsAt: 500n,
    active: true,
    sellsA: pad("0x07"),
    amountPerRun: pad("0x04"),
    budgetLeft: pad("0x05"),
  };
}

describe("order and plan lists", () => {
  beforeEach(() => {
    state.job = JOB_ADDRESS;
    state.connection = { status: "connected", address: ME, chainId: 97 };
    state.read.mockReset();
    state.blockNumber.mockReset().mockResolvedValue(100_000n);
    state.events.mockReset().mockResolvedValue([]);
  });

  it("lists only this wallet's open orders", async () => {
    state.read.mockImplementation(
      async (_config, call: { functionName: string; args?: bigint[] }) => {
        if (call.functionName === "openOrders") return [1n, 2n, 3n];
        const id = call.args?.[0];
        return id === 1n ? order(ME) : id === 2n ? order(OTHER) : order(ME, false);
      }
    );
    const { result } = renderHook(() => useOpenOrders(), { wrapper });
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    if (result.current.status !== "ready") throw new Error("not ready");
    expect(result.current.items).toEqual([
      {
        id: 1n,
        tokenA: usdt,
        tokenB: btc,
        expiresAt: 100n,
        sellsA: pad("0x06"),
        amount: pad("0x01"),
        limitPrice: pad("0x02"),
        filled: pad("0x03"),
      },
    ]);
  });

  it("is empty when nothing is open", async () => {
    state.read.mockResolvedValue([]);
    const { result } = renderHook(() => useOpenOrders(), { wrapper });
    await waitFor(() => expect(result.current).toEqual({ status: "ready", items: [] }));
  });

  it("offers a retry when reading fails", async () => {
    state.read.mockRejectedValue(new Error("down"));
    const { result } = renderHook(() => useActivePlans(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("failed"));
  });

  it("waits for a wallet on the right network", () => {
    state.connection = { status: "disconnected" };
    const { result } = renderHook(() => useOpenOrders(), { wrapper });
    expect(result.current.status).toBe("no-wallet");
    expect(state.read).not.toHaveBeenCalled();
  });

  it("keeps loading, not asking for a wallet, while the wallet comes back after a reload", () => {
    state.connection = { status: "reconnecting" };
    const { result } = renderHook(() => useOpenOrders(), { wrapper });
    expect(result.current.status).toBe("loading");
  });

  it("keeps the plan list loading too while the wallet comes back", () => {
    state.connection = { status: "reconnecting" };
    const { result } = renderHook(() => useActivePlans(), { wrapper });
    expect(result.current.status).toBe("loading");
  });

  it("reads nothing before the books are set up", () => {
    state.job = null;
    const { result } = renderHook(() => useActivePlans(), { wrapper });
    expect(result.current.status).toBe("no-wallet");
    expect(state.read).not.toHaveBeenCalled();
    expect(renderHook(() => useJobAddress("limit"), { wrapper }).result.current).toBeNull();
  });

  it("lists this wallet's active plans", async () => {
    state.read.mockImplementation(
      async (_config, call: { functionName: string; args?: bigint[] }) =>
        call.functionName === "activePlans"
          ? [4n, 5n]
          : call.args?.[0] === 4n
            ? plan(ME)
            : plan(OTHER)
    );
    const { result } = renderHook(() => useActivePlans(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    if (result.current.status !== "ready") throw new Error("not ready");
    expect(result.current.items.map((item) => item.id)).toEqual([4n]);
    expect(result.current.items[0]).toMatchObject({
      tokenA: usdt,
      tokenB: btc,
      sellsA: pad("0x07"),
      interval: 3_600n,
    });
  });

  it("groups each plan's buys from the network record", async () => {
    state.events.mockImplementation(async (filter: { fromBlock: bigint }) =>
      filter.fromBlock === 90_001n
        ? [
            {
              args: { planId: 4n, paidA: pad("0x0a"), paidB: pad("0x1a") },
              transactionHash: pad("0xa1"),
            },
            {
              args: { planId: 4n, paidA: pad("0x0b"), paidB: pad("0x1b") },
              transactionHash: pad("0xa2"),
            },
          ]
        : []
    );
    const { result } = renderHook(() => usePlanRuns([4n]), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).toEqual({
      "4": [
        { hash: pad("0xa1"), paidA: pad("0x0a"), paidB: pad("0x1a") },
        { hash: pad("0xa2"), paidA: pad("0x0b"), paidB: pad("0x1b") },
      ],
    });
    expect(state.events).toHaveBeenCalledWith(
      expect.objectContaining({
        address: JOB_ADDRESS,
        eventName: "PlanRan",
        args: { planId: [4n] },
      })
    );
  });
});
