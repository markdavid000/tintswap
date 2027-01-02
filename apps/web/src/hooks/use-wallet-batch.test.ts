import { act, renderHook } from "@testing-library/react";
import {
  AtomicReadyWalletRejectedUpgradeError,
  MethodNotFoundRpcError,
  UnsupportedChainIdError,
  UserRejectedRequestError,
} from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletCall } from "@/lib/wallet-calls";
import { useWalletBatch } from "./use-wallet-batch";

const { ACCOUNT, state } = vi.hoisted(() => ({
  ACCOUNT: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const,
  state: {
    connection: { status: "connected", chainId: 97 } as { status: string; chainId?: number },
    capabilities: undefined as undefined | { atomic?: { status: string } },
    useCapabilities: vi.fn(),
    simulate: vi.fn(),
    sendCalls: vi.fn(),
    waitCalls: vi.fn(),
    sendTransaction: vi.fn(),
    waitReceipt: vi.fn(),
    fees: vi.fn(),
    client: {} as object | undefined,
  },
}));

vi.mock("wagmi", () => ({
  useConfig: () => ({}),
  useConnection: () => ({ ...state.connection, address: ACCOUNT }),
  useCapabilities: (options: unknown) => {
    state.useCapabilities(options);
    return { data: state.capabilities };
  },
}));
vi.mock("wagmi/actions", () => ({
  getPublicClient: () => state.client,
  sendCalls: state.sendCalls,
  waitForCallsStatus: state.waitCalls,
  sendTransaction: state.sendTransaction,
  waitForTransactionReceipt: state.waitReceipt,
  estimateFeesPerGas: state.fees,
}));
vi.mock("viem/actions", () => ({ simulateCalls: state.simulate }));

const TOKEN = "0x00000000000000000000000000000000000000a1";
const POOL = "0x00000000000000000000000000000000000000b2";
const CALLS: WalletCall[] = [
  { to: TOKEN, data: "0x01" },
  { to: TOKEN, data: "0x02" },
  { to: POOL, data: "0x03", value: 7n },
];
const LOG = { address: POOL, data: "0x", topics: [] };

describe("useWalletBatch", () => {
  beforeEach(() => {
    state.connection = { status: "connected", chainId: 97 };
    state.capabilities = { atomic: { status: "supported" } };
    state.client = {};
    state.useCapabilities.mockReset();
    state.simulate.mockReset().mockResolvedValue({
      results: CALLS.map(() => ({ status: "success" })),
    });
    state.sendCalls.mockReset().mockResolvedValue({ id: "0xb47c" });
    state.waitCalls.mockReset().mockResolvedValue({
      status: "success",
      receipts: [{ status: "success", transactionHash: "0xdone", logs: [LOG] }],
    });
    state.sendTransaction.mockReset().mockResolvedValue("0xone");
    state.waitReceipt.mockReset().mockResolvedValue({ status: "success", logs: [LOG] });
    state.fees.mockReset().mockResolvedValue({ maxFeePerGas: 5n, maxPriorityFeePerGas: 1n });
  });

  it("reads what the wallet can do on BNB Chain testnet, only while connected there", () => {
    renderHook(() => useWalletBatch());
    expect(state.useCapabilities).toHaveBeenLastCalledWith({
      chainId: 97,
      query: { enabled: true, retry: false },
    });
    state.connection = { status: "connected", chainId: 1 };
    renderHook(() => useWalletBatch());
    expect(state.useCapabilities).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: { enabled: false, retry: false } })
    );
  });

  it("batches when the wallet says it is ready or already set up, unless asked for steps", () => {
    for (const status of ["supported", "ready"]) {
      state.capabilities = { atomic: { status } };
      const { result } = renderHook(() => useWalletBatch());
      expect(result.current.willBatch("auto")).toBe(true);
      expect(result.current.willBatch("steps")).toBe(false);
    }
  });

  it("keeps one confirmation per step when the wallet can't batch or doesn't say", () => {
    for (const capabilities of [{ atomic: { status: "unsupported" } }, {}, undefined]) {
      state.capabilities = capabilities;
      const { result } = renderHook(() => useWalletBatch());
      expect(result.current.willBatch("auto")).toBe(false);
    }
  });

  it("checks the whole batch, sends it as one request that must run together, and returns the receipt", async () => {
    const report = vi.fn();
    const { result } = renderHook(() => useWalletBatch());
    let sent: unknown;
    await act(async () => {
      sent = await result.current.sendBatch(CALLS, report);
    });
    expect(state.simulate).toHaveBeenCalledWith(state.client, { account: ACCOUNT, calls: CALLS });
    expect(state.sendCalls).toHaveBeenCalledTimes(1);
    expect(state.sendCalls).toHaveBeenCalledWith(
      {},
      { account: ACCOUNT, chainId: 97, calls: CALLS, forceAtomic: true }
    );
    expect(state.simulate.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      state.sendCalls.mock.invocationCallOrder[0] ?? -Infinity
    );
    expect(state.waitCalls).toHaveBeenCalledWith({}, expect.objectContaining({ id: "0xb47c" }));
    expect(report.mock.calls.map(([step]) => step)).toEqual(["confirming", "sending"]);
    expect(sent).toEqual({ hash: "0xdone", logs: [LOG] });
    expect(state.sendTransaction).not.toHaveBeenCalled();
  });

  it("sends a single call as a plain request, so the wallet isn't asked to change the account", async () => {
    const report = vi.fn();
    const { result } = renderHook(() => useWalletBatch());
    let sent: unknown;
    await act(async () => {
      sent = await result.current.sendBatch([{ to: POOL, data: "0x03", value: 7n }], report);
    });
    expect(state.sendCalls).not.toHaveBeenCalled();
    expect(state.sendTransaction).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        account: ACCOUNT,
        to: POOL,
        data: "0x03",
        value: 7n,
        maxFeePerGas: 5n,
      })
    );
    expect(sent).toEqual({ hash: "0xone", logs: [LOG] });
  });

  it("offers steps after the person turns down the prompt or the account upgrade", async () => {
    const { result } = renderHook(() => useWalletBatch());
    for (const refusal of [
      new UserRejectedRequestError(new Error("no")),
      new AtomicReadyWalletRejectedUpgradeError(new Error("no")),
      new UnsupportedChainIdError(new Error("no")),
    ]) {
      state.sendCalls.mockRejectedValueOnce(refusal);
      await act(async () => {
        await expect(result.current.sendBatch(CALLS, vi.fn())).rejects.toBe(refusal);
      });
      expect(result.current.offerSteps).toBe(true);
    }
    act(() => {
      result.current.willBatch("steps");
    });
    expect(result.current.offerSteps).toBe(false);
  });

  it("does not offer steps for other failures, and clears the offer once a batch is sent", async () => {
    const { result } = renderHook(() => useWalletBatch());
    state.sendCalls.mockRejectedValueOnce(new UserRejectedRequestError(new Error("no")));
    await act(async () => {
      await expect(result.current.sendBatch(CALLS, vi.fn())).rejects.toThrow();
    });
    expect(result.current.offerSteps).toBe(true);
    await act(async () => {
      await result.current.sendBatch(CALLS, vi.fn());
    });
    expect(result.current.offerSteps).toBe(false);
    state.sendCalls.mockRejectedValueOnce(new Error("wallet broke"));
    await act(async () => {
      await expect(result.current.sendBatch(CALLS, vi.fn())).rejects.toThrow("wallet broke");
    });
    expect(result.current.offerSteps).toBe(false);
  });

  it("fails with the batch id when the batch or any of its receipts did not go through", async () => {
    const { result } = renderHook(() => useWalletBatch());
    for (const outcome of [
      { status: "failure", receipts: [] },
      {
        status: "success",
        receipts: [{ status: "reverted", transactionHash: "0xdone", logs: [] }],
      },
      { status: "success", receipts: [] },
    ]) {
      state.waitCalls.mockResolvedValueOnce(outcome);
      await act(async () => {
        await expect(result.current.sendBatch(CALLS, vi.fn())).rejects.toThrow(
          "Batch 0xb47c did not go through."
        );
      });
    }
  });

  it("passes on a failed wait, so the action can say it may still land", async () => {
    const timeout = new Error("timed out");
    state.waitCalls.mockRejectedValueOnce(timeout);
    const { result } = renderHook(() => useWalletBatch());
    await act(async () => {
      await expect(result.current.sendBatch(CALLS, vi.fn())).rejects.toBe(timeout);
    });
  });

  it("stops before the prompt when the check says a call would fail", async () => {
    const refused = new Error("Refused: Expired");
    state.simulate.mockResolvedValue({
      results: [{ status: "success" }, { status: "failure", error: refused }],
    });
    const { result } = renderHook(() => useWalletBatch());
    await act(async () => {
      await expect(result.current.sendBatch(CALLS, vi.fn())).rejects.toBe(refused);
    });
    expect(state.sendCalls).not.toHaveBeenCalled();
  });

  it("leaves the check to the wallet when the network can't run it", async () => {
    state.simulate.mockRejectedValue(new MethodNotFoundRpcError(new Error("eth_simulateV1")));
    const { result } = renderHook(() => useWalletBatch());
    await act(async () => {
      await result.current.sendBatch(CALLS, vi.fn());
    });
    expect(state.sendCalls).toHaveBeenCalledTimes(1);
  });

  it("refuses without a wallet on the right network", async () => {
    state.connection = { status: "disconnected" };
    const { result } = renderHook(() => useWalletBatch());
    await act(async () => {
      await expect(result.current.sendBatch(CALLS, vi.fn())).rejects.toThrow(
        "No wallet is connected."
      );
    });
    expect(state.sendCalls).not.toHaveBeenCalled();
  });
});
