import { act, renderHook } from "@testing-library/react";
import type * as contracts from "@tintswap/contracts";
import { confidentialTokenAbi, tintPlansAbi } from "@tintswap/contracts";
import { type Hex, decodeFunctionData, getAddress, pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useCreatePlan } from "./use-create-plan";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Order tokens are missing.");

const { ACCOUNT, PLANS_ADDRESS, state } = vi.hoisted(() => ({
  ACCOUNT: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const,
  PLANS_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const,
  state: {
    orders: null as `0x${string}` | null,
    chainId: 97,
    encrypt: vi.fn(),
    simulate: vi.fn(),
    write: vi.fn(),
    wait: vi.fn(),
    fees: vi.fn(),
    read: vi.fn(),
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
const batch = vi.hoisted(() => ({
  canBatch: false,
  willBatch: vi.fn(),
  sendBatch: vi.fn(),
  offerSteps: false,
}));

vi.mock("@/hooks/use-wallet-batch", () => ({ useWalletBatch: () => batch }));
vi.mock("wagmi", () => ({
  useConfig: () => ({}),
  useConnection: () => ({ status: "connected", address: ACCOUNT, chainId: state.chainId }),
}));
vi.mock("wagmi/actions", () => ({
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: state.fees,
  readContract: state.read,
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: state.invalidate }),
}));
vi.mock("@/hooks/use-zama", () => ({ useEncrypt: () => ({ mutateAsync: state.encrypt }) }));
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

const HANDLES = [pad("0x0a"), pad("0x0b"), pad("0x0c"), pad("0x0d")];
const PLAN = {
  sell: usdt,
  buy: btc,
  budget: 250_000_000n,
  amountPerRun: 62_500_000n,
  interval: 86_400n,
  endsAt: 1_800_302_400n,
};

const [LOW, HIGH] =
  BigInt(usdt.confidentialAddress) < BigInt(btc.confidentialAddress) ? [usdt, btc] : [btc, usdt];

describe("useCreatePlan", () => {
  beforeEach(() => {
    state.orders = PLANS_ADDRESS;
    state.chainId = 97;
    state.encrypt.mockReset().mockResolvedValue({ encryptedValues: HANDLES, inputProof: "0x2222" });
    state.read.mockReset().mockResolvedValue(true);
    state.simulate.mockReset().mockResolvedValue({});
    state.write.mockReset().mockResolvedValue("0xfeed");
    state.wait.mockReset().mockResolvedValue({ status: "success", logs: [] });
    state.fees.mockReset().mockResolvedValue({ maxFeePerGas: 5n, maxPriorityFeePerGas: 1n });
    state.record.mockClear();
    batch.canBatch = false;
    batch.willBatch
      .mockReset()
      .mockImplementation((mode: string) => batch.canBatch && mode === "auto");
    batch.sendBatch.mockReset().mockResolvedValue({ hash: "0xba7c4", logs: [] });
    state.refresh.mockClear();
    state.invalidate.mockClear();
    state.error.mockClear();
  });

  it("hides the budget on the sold side, zero on the other, the direction and the amount per buy", async () => {
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    const sellsA = LOW.key === "USDT";
    expect(state.encrypt).toHaveBeenCalledWith({
      values: [
        { type: "euint64", value: sellsA ? 250_000_000n : 0n },
        { type: "euint64", value: sellsA ? 0n : 250_000_000n },
        { type: "ebool", value: sellsA },
        { type: "euint64", value: 62_500_000n },
      ],
      contractAddress: PLANS_ADDRESS,
      userAddress: ACCOUNT,
    });
  });

  it("sends the two tokens in fixed order to the plans book in one call", async () => {
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    const call = state.write.mock.calls[0]?.[1];
    expect(call).toMatchObject({
      address: PLANS_ADDRESS,
      functionName: "create",
      account: ACCOUNT,
      maxFeePerGas: 5n,
    });
    expect(call.args[0]).toEqual({
      tokenA: LOW.confidentialAddress,
      tokenB: HIGH.confidentialAddress,
      interval: 86_400n,
      endsAt: 1_800_302_400n,
      amountA: HANDLES[0],
      amountB: HANDLES[1],
      sellsA: HANDLES[2],
      amountPerRun: HANDLES[3],
      proof: "0x2222",
    });
  });

  it("asks once to let the plans book move each token when needed", async () => {
    state.read.mockResolvedValue(false);
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    const names = state.write.mock.calls.map((call) => call[1].functionName);
    expect(names).toEqual(["setOperator", "setOperator", "create"]);
  });

  it("refreshes the balance, reloads the plans and records the activity once it lands", async () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useCreatePlan(onDone));
    await act(async () => result.current.start(PLAN));
    expect(state.refresh).toHaveBeenCalledWith([usdt, btc]);
    expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["orders", "plans"] });
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({
        kind: "plan",
        step: "created",
        hash: "0xfeed",
        tokens: [usdt, btc],
      })
    );
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith("0xfeed"));
  });

  it("reports working while it runs", async () => {
    let finish: (value: unknown) => void = () => undefined;
    state.wait.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useCreatePlan());
    act(() => result.current.start(PLAN));
    await vi.waitFor(() => expect(result.current.status.kind).toBe("sending"));
    expect(result.current.working).toBe(true);
    await act(async () => finish({ status: "success", logs: [] }));
  });

  it("records nothing and shows an error when setting up fails", async () => {
    state.wait.mockResolvedValue({ status: "reverted", logs: [] });
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    await vi.waitFor(() => expect(result.current.status.kind).toBe("failed"));
    expect(state.record).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalled();
  });

  it("does nothing before scheduled buys are set up on the network", async () => {
    state.orders = null;
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    expect(state.encrypt).not.toHaveBeenCalled();
    expect(state.write).not.toHaveBeenCalled();
  });

  it("does nothing on the wrong network", async () => {
    state.chainId = 1;
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    expect(state.write).not.toHaveBeenCalled();
  });

  describe("when the wallet can confirm everything at once", () => {
    function sentCalls() {
      const calls: { to: string; data: Hex }[] = batch.sendBatch.mock.calls[0]?.[0] ?? [];
      return calls.map((call) => {
        const abi = call.to === PLANS_ADDRESS ? tintPlansAbi : confidentialTokenAbi;
        return { to: call.to, ...decodeFunctionData({ abi, data: call.data }) };
      });
    }

    beforeEach(() => {
      batch.canBatch = true;
    });

    it("asks once for both token permissions and the new plan, in that order", async () => {
      state.read.mockResolvedValue(false);
      const { result } = renderHook(() => useCreatePlan());
      await act(async () => result.current.start(PLAN));
      expect(batch.sendBatch).toHaveBeenCalledTimes(1);
      expect(state.write).not.toHaveBeenCalled();
      const calls = sentCalls();
      expect(calls.map((call) => [call.to, call.functionName])).toEqual([
        [LOW.confidentialAddress, "setOperator"],
        [HIGH.confidentialAddress, "setOperator"],
        [PLANS_ADDRESS, "create"],
      ]);
      expect(calls[0]?.args?.[0]).toBe(PLANS_ADDRESS);
      expect(calls[2]?.args?.[0]).toMatchObject({
        tokenA: getAddress(LOW.confidentialAddress),
        tokenB: getAddress(HIGH.confidentialAddress),
        amountA: HANDLES[0],
        proof: "0x2222",
      });
      expect(state.encrypt.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
        batch.sendBatch.mock.invocationCallOrder[0] ?? -Infinity
      );
      expect(state.record).toHaveBeenCalledWith(
        ACCOUNT,
        expect.objectContaining({ kind: "plan", step: "created", hash: "0xba7c4" })
      );
      expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["orders", "plans"] });
    });

    it("leaves out permissions the wallet already gave", async () => {
      const { result } = renderHook(() => useCreatePlan());
      await act(async () => result.current.start(PLAN));
      expect(sentCalls().map((call) => call.functionName)).toEqual(["create"]);
    });

    it("asks step by step when the person chooses to", async () => {
      state.read.mockResolvedValue(false);
      const { result } = renderHook(() => useCreatePlan());
      await act(async () => result.current.start(PLAN, "steps"));
      expect(batch.willBatch).toHaveBeenCalledWith("steps");
      expect(batch.sendBatch).not.toHaveBeenCalled();
      expect(state.write).toHaveBeenCalledTimes(3);
    });

    it("records nothing and shows the failure when the batch fails", async () => {
      batch.sendBatch.mockRejectedValue(new Error("Batch 0x1 did not go through."));
      const { result } = renderHook(() => useCreatePlan());
      await act(async () => result.current.start(PLAN));
      await vi.waitFor(() => expect(result.current.status.kind).toBe("failed"));
      expect(state.record).not.toHaveBeenCalled();
      expect(state.error).toHaveBeenCalled();
    });
  });
});
