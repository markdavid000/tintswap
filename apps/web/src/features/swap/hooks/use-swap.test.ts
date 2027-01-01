import { act, renderHook } from "@testing-library/react";
import { bscTestnetDeployment, confidentialTokenAbi, tintSwapPoolAbi } from "@tintswap/contracts";
import {
  BaseError,
  ContractFunctionRevertedError,
  type Hex,
  decodeFunctionData,
  encodeErrorResult,
  encodeEventTopics,
  erc20Abi,
  getAddress,
  pad,
} from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BNB_POOL_ADDRESS } from "@/config/bnb-chain-deployment.testing";
import { findToken } from "@/config/tokens";
import { errorCopy } from "@/lib/copy";
import { LandedFailedError } from "@/lib/errors";
import { useSwap } from "./use-swap";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});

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
      shield: vi.fn(),
      resume: vi.fn(),
      wrapped: vi.fn(),
      fetch: vi.fn(),
      now: 1_800_000_000_000,
      refresh: vi.fn(async () => undefined),
      refreshActivity: vi.fn(() => Promise.resolve()),
      recordActivity: vi.fn(() => Promise.resolve()),
    },
  };
});

const batch = vi.hoisted(() => ({
  canBatch: false,
  willBatch: vi.fn(),
  sendBatch: vi.fn(),
  offerSteps: false,
}));

vi.mock("@/hooks/use-wallet-batch", () => ({ useWalletBatch: () => batch }));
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
vi.mock("@/hooks/use-zama", () => ({
  useEncrypt: () => ({ mutateAsync: state.encrypt }),
  useLoadZamaSdk: () => async () => ({ createWrappedToken: state.wrapped }),
}));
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

const PLAN = {
  sell: usdt,
  buy: btc,
  amount: 500_000_000n,
  minimum: 410n,
  deadlineMinutes: 20,
  from: "hidden" as const,
};

function staleRefusal() {
  return new BaseError("wrapped", {
    cause: new ContractFunctionRevertedError({
      abi: tintSwapPoolAbi,
      functionName: "swap",
      data: encodeErrorResult({
        abi: tintSwapPoolAbi,
        errorName: "StalePrice",
        args: ["0x0000000000000000000000000000000000000001", 1n],
      }),
    }),
  });
}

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
    batch.canBatch = false;
    batch.willBatch
      .mockReset()
      .mockImplementation((mode: string) => batch.canBatch && mode === "auto");
    batch.sendBatch.mockReset().mockResolvedValue({
      hash: "0xba7c4",
      logs: [
        transferLog(btc.confidentialAddress, POOL, ACCOUNT, PAID),
        transferLog(usdt.confidentialAddress, POOL, ACCOUNT, REFUND),
      ],
    });
    state.shield.mockReset().mockResolvedValue({ txHash: "0xshield" });
    state.resume.mockReset().mockResolvedValue({ txHash: "0xfinal" });
    state.wrapped.mockReset().mockImplementation((address: string) => ({
      address,
      shield: state.shield,
      resumeUnshield: state.resume,
    }));
  });

  it("refreshes both balances once the swap lands, and leaves hidden tokens hidden", async () => {
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start(PLAN));
    expect(state.shield).not.toHaveBeenCalled();
    expect(state.resume).not.toHaveBeenCalled();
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
      from: "hidden",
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

  it("swaps two BNB Chain tokens in their own pool", async () => {
    const cusdt = findToken("BSC_USDT");
    const cbtcb = findToken("BSC_BTCB");
    if (!cusdt || !cbtcb) throw new Error("BNB Chain tokens are missing.");
    state.read.mockImplementation(async (_config, call: { functionName: string }) =>
      call.functionName === "isOperator" ? false : 7n
    );
    const onDone = vi.fn();
    const { result } = renderHook(() => useSwap(onDone));
    await act(async () => result.current.start({ ...PLAN, sell: cusdt, buy: cbtcb }));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(state.encrypt).toHaveBeenCalledWith(
      expect.objectContaining({ contractAddress: BNB_POOL_ADDRESS })
    );
    const calls = state.simulate.mock.calls.map(([, call]) => call);
    expect(calls.find((call) => call.functionName === "swap")).toMatchObject({
      address: BNB_POOL_ADDRESS,
    });
    for (const call of calls.filter((entry) => entry.functionName === "setOperator"))
      expect(call.args[0]).toBe(BNB_POOL_ADDRESS);
    expect(calls.some((call) => call.address === POOL)).toBe(false);
  });

  it("hides visible tokens first, swaps, then makes what arrived visible again", async () => {
    const cusdt = findToken("BSC_USDT");
    const cbtcb = findToken("BSC_BTCB");
    if (!cusdt || !cbtcb) throw new Error("BNB Chain tokens are missing.");
    state.wait.mockResolvedValue({
      status: "success",
      logs: [transferLog(cbtcb.confidentialAddress, BNB_POOL_ADDRESS, ACCOUNT, PAID)],
    });
    const onDone = vi.fn();
    const { result } = renderHook(() => useSwap(onDone));
    await act(async () =>
      result.current.start({
        ...PLAN,
        sell: cusdt,
        buy: cbtcb,
        amount: 5_000_000n,
        from: "visible",
      })
    );
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(state.wrapped).toHaveBeenCalledWith(cusdt.confidentialAddress);
    expect(state.shield).toHaveBeenCalledWith(
      5_000_000_000_000_000_000n,
      expect.objectContaining({ approvalStrategy: "exact" })
    );
    const writes = state.write.mock.calls.map(([, call]) => call);
    const swapAt = writes.findIndex((call) => call.functionName === "swap");
    const unwrapAt = writes.findIndex((call) => call.functionName === "unwrap");
    expect(state.shield.mock.invocationCallOrder[0]).toBeLessThan(
      state.write.mock.invocationCallOrder[swapAt] ?? 0
    );
    expect(unwrapAt).toBeGreaterThan(swapAt);
    expect(writes[unwrapAt]).toMatchObject({
      address: cbtcb.confidentialAddress,
      args: [ACCOUNT, ACCOUNT, PAID],
    });
    expect(state.wrapped).toHaveBeenCalledWith(cbtcb.confidentialAddress);
    expect(state.resume).toHaveBeenCalledWith("0xabc", expect.any(Object));
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ from: "visible", received: PAID })
    );
  });

  it("stops with an error when nothing arrived to make visible", async () => {
    const cusdt = findToken("BSC_USDT");
    const cbtcb = findToken("BSC_BTCB");
    if (!cusdt || !cbtcb) throw new Error("BNB Chain tokens are missing.");
    state.wait.mockResolvedValue({ status: "success", logs: [] });
    const { result } = renderHook(() => useSwap());
    await act(async () =>
      result.current.start({ ...PLAN, sell: cusdt, buy: cbtcb, from: "visible" })
    );
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(result.current.status.kind).toBe("failed");
    expect(state.resume).not.toHaveBeenCalled();
  });

  it("refuses a pair across the two pools before asking the wallet anything", async () => {
    const cusdt = findToken("BSC_USDT");
    if (!cusdt) throw new Error("BNB Chain USDT is missing.");
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start({ ...PLAN, buy: cusdt }));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(result.current.status.kind).toBe("failed");
    expect(state.write).not.toHaveBeenCalled();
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

  it("says plainly when the price went old on the wallet prompt, and a retry asks for a fresh one", async () => {
    state.wait.mockResolvedValueOnce({ status: "reverted", logs: [] });
    state.simulate
      .mockImplementationOnce(async (_config, request) => ({ request }))
      .mockRejectedValueOnce(staleRefusal());
    const { result } = renderHook(() => useSwap());
    await act(async () => result.current.start(PLAN));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(result.current.status).toEqual({
      kind: "failed",
      reason: errorCopy.retryable.StalePrice,
    });
    expect(state.fetch).toHaveBeenCalledTimes(1);
    await act(async () => result.current.start(PLAN));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(state.fetch).toHaveBeenCalledTimes(2);
    expect(result.current.status.kind).toBe("done");
  });

  describe("when the wallet can confirm everything at once", () => {
    const sentCalls = () => {
      const calls: { to: string; data: Hex; value?: bigint }[] =
        batch.sendBatch.mock.calls[0]?.[0] ?? [];
      return calls.map((call) => {
        const pool = call.to === POOL || call.to === BNB_POOL_ADDRESS;
        const wrapper = [
          usdt.confidentialAddress,
          btc.confidentialAddress,
          findToken("BSC_USDT")?.confidentialAddress,
          findToken("BSC_BTCB")?.confidentialAddress,
        ].includes(call.to as Hex);
        const abi = pool ? tintSwapPoolAbi : wrapper ? confidentialTokenAbi : erc20Abi;
        return { to: call.to, value: call.value, ...decodeFunctionData({ abi, data: call.data }) };
      });
    };

    beforeEach(() => {
      batch.canBatch = true;
      state.encrypt.mockResolvedValue({
        encryptedValues: [pad("0x01"), pad("0x02"), pad("0x03"), pad("0x04")],
        inputProof: "0x2222",
      });
    });

    it("asks once for both token permissions and the swap, in that order, with fresh prices", async () => {
      state.read.mockImplementation(async (_config, call: { functionName: string }) =>
        call.functionName === "isOperator" ? false : 7n
      );
      const onDone = vi.fn();
      const { result } = renderHook(() => useSwap(onDone));
      await act(async () => result.current.start(PLAN));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(state.write).not.toHaveBeenCalled();
      expect(batch.sendBatch).toHaveBeenCalledTimes(1);
      const calls = sentCalls();
      expect(calls.map((call) => [call.to, call.functionName])).toEqual([
        [usdt.confidentialAddress, "setOperator"],
        [btc.confidentialAddress, "setOperator"],
        [POOL, "swap"],
      ]);
      expect(calls[0]?.args?.[0]).toBe(getAddress(POOL));
      expect(calls[2]).toMatchObject({
        value: 7n,
        args: [
          {
            amountA: pad("0x01"),
            amountB: pad("0x02"),
            minOutA: pad("0x03"),
            minOutB: pad("0x04"),
          },
          "0x2222",
          ["0x5555"],
        ],
      });
      expect(state.encrypt.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
        batch.sendBatch.mock.invocationCallOrder[0] ?? -Infinity
      );
      expect(state.fetch.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
        batch.sendBatch.mock.invocationCallOrder[0] ?? -Infinity
      );
      expect(onDone).toHaveBeenCalledWith(
        expect.objectContaining({ received: PAID, refunded: REFUND, receipt: "0xba7c4" })
      );
    });

    it("sends only the swap once the pool may move both tokens", async () => {
      const { result } = renderHook(() => useSwap());
      await act(async () => result.current.start(PLAN));
      expect(sentCalls().map((call) => call.functionName)).toEqual(["swap"]);
    });

    it("shields, allows and swaps a visible balance in one go, then makes what arrived visible", async () => {
      const cusdt = findToken("BSC_USDT");
      const cbtcb = findToken("BSC_BTCB");
      if (!cusdt || !cbtcb) throw new Error("BNB Chain tokens are missing.");
      state.read.mockImplementation(async (_config, call: { functionName: string }) =>
        call.functionName === "isOperator" ? false : 0n
      );
      batch.sendBatch.mockResolvedValue({
        hash: "0xba7c4",
        logs: [transferLog(cbtcb.confidentialAddress, BNB_POOL_ADDRESS, ACCOUNT, PAID)],
      });
      const { result } = renderHook(() => useSwap());
      await act(async () =>
        result.current.start({
          ...PLAN,
          sell: cusdt,
          buy: cbtcb,
          amount: 5_000_000n,
          from: "visible",
        })
      );
      await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(state.shield).not.toHaveBeenCalled();
      expect(sentCalls().map((call) => [call.to, call.functionName])).toEqual([
        [cusdt.address, "approve"],
        [cusdt.confidentialAddress, "wrap"],
        [cusdt.confidentialAddress, "setOperator"],
        [cbtcb.confidentialAddress, "setOperator"],
        [BNB_POOL_ADDRESS, "swap"],
      ]);
      expect(sentCalls()[1]?.args).toEqual([ACCOUNT, 5_000_000_000_000_000_000n]);
      expect(state.write).toHaveBeenCalledTimes(1);
      expect(state.write.mock.calls[0]?.[1]).toMatchObject({
        functionName: "unwrap",
        args: [ACCOUNT, ACCOUNT, PAID],
      });
      expect(state.resume).toHaveBeenCalledWith("0xabc", expect.any(Object));
    });

    it("asks step by step when the person chooses to", async () => {
      state.read.mockImplementation(async (_config, call: { functionName: string }) =>
        call.functionName === "isOperator" ? false : 7n
      );
      const { result } = renderHook(() => useSwap());
      await act(async () => result.current.start(PLAN, "steps"));
      expect(batch.willBatch).toHaveBeenCalledWith("steps");
      expect(batch.sendBatch).not.toHaveBeenCalled();
      expect(state.write).toHaveBeenCalledTimes(3);
    });

    it("fails and records nothing when the batch fails", async () => {
      batch.sendBatch.mockRejectedValue(new Error("Batch 0x1 did not go through."));
      const { result } = renderHook(() => useSwap());
      await act(async () => result.current.start(PLAN));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(result.current.status.kind).toBe("failed");
      expect(state.recordActivity).not.toHaveBeenCalled();
    });

    it("says plainly when the price went old on the prompt in one go, and a retry asks for a fresh one", async () => {
      batch.sendBatch.mockRejectedValueOnce(new LandedFailedError("Batch 0x1"));
      state.simulate.mockRejectedValueOnce(staleRefusal());
      const { result } = renderHook(() => useSwap());
      await act(async () => result.current.start(PLAN));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(result.current.status).toEqual({
        kind: "failed",
        reason: errorCopy.retryable.StalePrice,
      });
      expect(state.simulate.mock.calls.at(-1)?.[1]).toMatchObject({
        address: POOL,
        functionName: "swap",
        value: 7n,
      });
      expect(state.recordActivity).not.toHaveBeenCalled();
      await act(async () => result.current.start(PLAN));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(state.fetch).toHaveBeenCalledTimes(2);
      expect(batch.sendBatch).toHaveBeenCalledTimes(2);
      expect(result.current.status.kind).toBe("done");
    });

    it("does not replay the swap when the batch failed before it landed", async () => {
      batch.sendBatch.mockRejectedValueOnce(new Error("The batch would not go through."));
      const { result } = renderHook(() => useSwap());
      await act(async () => result.current.start(PLAN));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(result.current.status.kind).toBe("failed");
      expect(state.simulate).not.toHaveBeenCalled();
    });
  });
});
