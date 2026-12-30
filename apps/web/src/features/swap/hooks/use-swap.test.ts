import { act, renderHook } from "@testing-library/react";
import { bscTestnetDeployment, confidentialTokenAbi } from "@tintswap/contracts";
import { type Hex, encodeEventTopics, pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useSwap } from "./use-swap";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Swap tokens are missing.");

const POOL = bscTestnetDeployment.pool;
const PRICES = bscTestnetDeployment.prices;
const PAID = pad("0xaa");
const REFUND = pad("0xbb");

const { ACCOUNT, state } = vi.hoisted(() => {
  const ACCOUNT = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
  return {
    ACCOUNT,
    state: {
      connection: { status: "connected", address: ACCOUNT, chainId: 97 } as {
        status: string;
        address?: string;
        chainId?: number;
      },
      read: vi.fn(),
      simulate: vi.fn(),
      write: vi.fn(),
      wait: vi.fn(),
      fees: vi.fn(),
      encrypt: vi.fn(),
      fetch: vi.fn(),
      now: 1_800_000_000_000,
      refresh: vi.fn(async () => undefined),
      refreshActivity: vi.fn(() => Promise.resolve()),
      recordActivity: vi.fn(() => Promise.resolve()),
    },
  };
});

vi.mock("wagmi", () => ({ useConfig: () => ({}), useConnection: () => state.connection }));
vi.mock("wagmi/actions", () => ({
  readContract: state.read,
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: state.fees,
}));
vi.mock("@/hooks/use-refresh-hidden-balances", () => ({
  useRefreshHiddenBalances: () => state.refresh,
}));
vi.mock("@/hooks/use-recent-activity", () => ({
  useRefreshActivity: () => state.refreshActivity,
  useRecordActivity: () => state.recordActivity,
}));
vi.mock("@zama-fhe/react-sdk", () => ({ useEncrypt: () => ({ mutateAsync: state.encrypt }) }));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

function transferLog(token: string, from: string, to: string, handle: Hex) {
  return {
    address: token,
    data: "0x",
    topics: encodeEventTopics({
      abi: confidentialTokenAbi,
      eventName: "ConfidentialTransfer",
      args: { from: from as Hex, to: to as Hex, amount: handle },
    }),
  };
}

const PLAN = { sell: usdt, buy: btc, amount: 500_000_000n, minimum: 410n, deadlineMinutes: 20 };

describe("useSwap", () => {
  beforeEach(() => {
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    vi.spyOn(Date, "now").mockReturnValue(state.now);
    state.read
      .mockReset()
      .mockImplementation(async (_config, call: { functionName: string }) =>
        call.functionName === "isOperator" ? true : 7n
      );
    state.simulate.mockReset().mockImplementation(async (_config, request) => ({ request }));
    state.write.mockReset().mockResolvedValue("0xabc");
    state.wait.mockReset().mockResolvedValue({
      status: "success",
      logs: [
        transferLog(btc.confidentialAddress, POOL, ACCOUNT, PAID),
        transferLog(usdt.confidentialAddress, POOL, ACCOUNT, REFUND),
      ],
    });
    state.fees.mockReset().mockResolvedValue({ maxFeePerGas: 100n, maxPriorityFeePerGas: 100n });
    state.encrypt.mockReset().mockResolvedValue({
      encryptedValues: [pad("0x01"), pad("0x02"), pad("0x03"), pad("0x04")],
      inputProof: "0xproof",
    });
    state.fetch.mockReset().mockResolvedValue({
      ok: true,
      json: async () => ({ prices: {}, updates: ["0x5555"] }),
    });
    vi.stubGlobal("fetch", state.fetch);
    state.refresh.mockClear();
  });

  it("refreshes both balances once the swap lands", async () => {
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start(PLAN));
    expect(state.refresh).toHaveBeenCalledWith([usdt, btc]);
    expect(state.recordActivity).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ kind: "swap", tokens: [usdt, btc] })
    );
  });

  it("starts hiding the amounts before the wallet is asked anything", async () => {
    state.read.mockImplementation(async (_config, call: { functionName: string }) =>
      call.functionName === "isOperator" ? false : 7n
    );
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start(PLAN));
    const hidden = state.encrypt.mock.invocationCallOrder[0] ?? Infinity;
    const firstAsk = state.write.mock.invocationCallOrder[0] ?? -Infinity;
    expect(hidden).toBeLessThan(firstAsk);
  });

  it("hides both amounts and both minimums for the pool, then swaps with fresh prices and their fee", async () => {
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start(PLAN));
    const sold = BigInt(usdt.confidentialAddress) < BigInt(btc.confidentialAddress);
    expect(state.encrypt).toHaveBeenCalledWith({
      values: (sold ? [500_000_000n, 0n, 0n, 410n] : [0n, 500_000_000n, 410n, 0n]).map((value) => ({
        type: "euint64",
        value,
      })),
      contractAddress: POOL,
      userAddress: ACCOUNT,
    });
    expect(String(state.fetch.mock.calls[0]?.[0])).toContain(
      btc.price.kind === "pyth" ? btc.price.priceId : "missing"
    );
    expect(state.read).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        address: PRICES,
        functionName: "pythUpdateFee",
        args: [["0x5555"]],
      })
    );
    const swap = state.simulate.mock.calls.find(([, call]) => call.functionName === "swap")?.[1];
    expect(swap).toMatchObject({
      address: POOL,
      account: ACCOUNT,
      value: 7n,
      args: [
        {
          deadline: BigInt(Math.floor(state.now / 1000) + 20 * 60),
          amountA: pad("0x01"),
          amountB: pad("0x02"),
          minOutA: pad("0x03"),
          minOutB: pad("0x04"),
        },
        "0xproof",
        ["0x5555"],
      ],
    });
  });

  it("checks each step without a fee price, so a wallet with little test BNB isn't refused, and pays the network's own fee", async () => {
    state.read.mockImplementation(async (_config, call: { functionName: string }) =>
      call.functionName === "isOperator" ? false : 7n
    );
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start(PLAN));
    expect(state.simulate).toHaveBeenCalledTimes(3);
    for (const [, call] of state.simulate.mock.calls) {
      expect(call).not.toHaveProperty("maxFeePerGas");
      expect(call).not.toHaveProperty("maxPriorityFeePerGas");
    }
    expect(state.write).toHaveBeenCalledTimes(3);
    for (const [, call] of state.write.mock.calls) {
      expect(call).toMatchObject({ maxFeePerGas: 100n, maxPriorityFeePerGas: 100n });
    }
  });

  it("returns where to read what arrived and what came back", async () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useSwap(onDone));
    await act(async () => result.current.start(PLAN));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(onDone).toHaveBeenCalledWith({
      sold: usdt,
      bought: btc,
      received: PAID,
      refunded: REFUND,
      receipt: "0xabc",
    });
  });

  it("lets the pool move each token once, before the first swap with it", async () => {
    state.read.mockImplementation(
      async (_config, call: { functionName: string; address: string }) =>
        call.functionName === "isOperator" ? call.address !== usdt.confidentialAddress : 0n
    );
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start(PLAN));
    const enabled = state.simulate.mock.calls
      .map(([, call]) => call)
      .filter((call) => call.functionName === "setOperator");
    expect(enabled).toHaveLength(1);
    expect(enabled[0]).toMatchObject({ address: usdt.confidentialAddress, account: ACCOUNT });
    expect(enabled[0]?.args[0]).toBe(POOL);
  });

  it("sends no price update and no fee for two fixed-price tokens", async () => {
    const usdc = findToken("USDC");
    if (!usdc) throw new Error("USDC is missing.");
    expect([usdt.price.kind, usdc.price.kind]).toEqual(["fixed", "fixed"]);
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start({ ...PLAN, buy: usdc }));
    expect(state.fetch).not.toHaveBeenCalled();
    const swap = state.simulate.mock.calls.find(([, call]) => call.functionName === "swap")?.[1];
    expect(swap).toMatchObject({ value: 0n, args: [expect.anything(), "0xproof", []] });
  });

  it("fails without a wallet, and when prices or the swap fail", async () => {
    const { result, rerender } = renderHook(() => useSwap());
    state.connection = { status: "disconnected" };
    rerender();
    await act(async () => result.current.start(PLAN));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(result.current.status.kind).toBe("failed");
    expect(state.encrypt).not.toHaveBeenCalled();
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    state.fetch.mockResolvedValue({ ok: false, status: 502, json: async () => ({}) });
    rerender();
    await act(async () => result.current.start(PLAN));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(result.current.status.kind).toBe("failed");
    expect(state.write).not.toHaveBeenCalled();
    state.fetch.mockResolvedValue({ ok: true, json: async () => ({ updates: ["0x5555"] }) });
    state.wait.mockResolvedValue({ status: "reverted", logs: [] });
    await act(async () => result.current.start(PLAN));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(result.current.status.kind).toBe("failed");
  });
});
