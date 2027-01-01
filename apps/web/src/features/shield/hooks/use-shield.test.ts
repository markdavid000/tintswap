import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { bscTestnetDeployment, confidentialTokenAbi } from "@tintswap/contracts";
import { createElement, type ReactNode } from "react";
import {
  type Hex,
  decodeFunctionData,
  encodeAbiParameters,
  encodeEventTopics,
  erc20Abi,
  getAddress,
} from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useShieldActions } from "./use-shield";

const usdt = findToken("USDT");
const bnb = findToken("BNB");
const btc = findToken("BTC");
if (!usdt || !bnb || !btc) throw new Error("Shield tokens are missing.");

const FINAL = `0x${"fe".repeat(32)}` as const;
const UNWRAP = `0x${"ab".repeat(32)}` as const;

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
      simulate: vi.fn(),
      read: vi.fn(),
      write: vi.fn(),
      wait: vi.fn(),
      fees: vi.fn(),
      shield: vi.fn(),
      unshield: vi.fn(),
      resume: vi.fn(),
      pending: null as string | null,
      refresh: vi.fn(async () => undefined),
      record: vi.fn(() => Promise.resolve()),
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
  simulateContract: state.simulate,
  readContract: state.read,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: state.fees,
}));
vi.mock("@/hooks/use-zama", () => ({
  useShield: () => ({ mutateAsync: state.shield }),
  useUnshield: () => ({ mutateAsync: state.unshield }),
  useResumeUnshield: () => ({ mutateAsync: state.resume }),
  usePendingUnshield: () => ({ data: state.pending }),
}));
vi.mock("@/hooks/use-refresh-hidden-balances", () => ({
  useRefreshHiddenBalances: () => state.refresh,
}));
vi.mock("@/hooks/use-recent-activity", () => ({ useRecordActivity: () => state.record }));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

function finalizedLog(token: `0x${string}`, receiver: `0x${string}`, amount: bigint) {
  return {
    address: token,
    topics: encodeEventTopics({
      abi: confidentialTokenAbi,
      eventName: "UnwrapFinalized",
      args: { receiver, unwrapRequestId: UNWRAP },
    }),
    data: encodeAbiParameters(
      [{ type: "bytes32" }, { type: "uint64" }],
      [`0x${"cd".repeat(32)}`, amount]
    ),
  };
}

function wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client: new QueryClient() }, children);
}

function mount(token = usdt, mode: "shield" | "unshield" = "shield") {
  return renderHook(() => useShieldActions(token, mode), { wrapper });
}

describe("useShieldActions", () => {
  beforeEach(() => {
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    state.simulate.mockReset().mockResolvedValue({ request: {} });
    state.write.mockReset().mockResolvedValue("0xabc");
    state.wait.mockReset().mockResolvedValue({ status: "success", transactionHash: "0xabc" });
    state.fees.mockReset().mockResolvedValue({ maxFeePerGas: 100n, maxPriorityFeePerGas: 100n });
    state.shield.mockReset().mockResolvedValue({ txHash: FINAL, receipt: { logs: [] } });
    state.unshield.mockReset();
    state.resume.mockReset();
    state.pending = null;
    state.refresh.mockClear();
    state.record.mockClear();
    state.read.mockReset().mockResolvedValue(0n);
    batch.canBatch = false;
    batch.willBatch
      .mockReset()
      .mockImplementation((mode: string) => batch.canBatch && mode === "auto");
    batch.sendBatch.mockReset().mockResolvedValue({ hash: "0xba7c4", logs: [] });
  });

  it("shields a token in its own units with an exact approval and records it", async () => {
    const { result } = mount(btc);
    await act(async () => result.current.action.start({ mode: "shield", token: btc, amount: 5n }));
    expect(state.shield).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 5n * 10n ** BigInt(btc.publicDecimals - btc.decimals),
        approvalStrategy: "exact",
      })
    );
    expect(state.refresh).toHaveBeenCalledWith([btc]);
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({ kind: "shield", hash: FINAL, tokens: [btc], amount: 5n })
    );
  });

  it("keeps a six-decimal token's amount as it is", async () => {
    const { result } = mount();
    await act(async () => result.current.action.start({ mode: "shield", token: usdt, amount: 5n }));
    expect(state.shield).toHaveBeenCalledWith(expect.objectContaining({ amount: 5n }));
  });

  it("shields BNB straight from the wallet balance", async () => {
    const { result } = mount(bnb);
    await act(async () =>
      result.current.action.start({ mode: "shield", token: bnb, amount: 8_000n })
    );
    expect(state.simulate).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        address: bscTestnetDeployment.bnbShield,
        functionName: "shield",
        value: 8_000n * 10n ** 12n,
      })
    );
    expect(state.shield).not.toHaveBeenCalled();
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({ kind: "shield", tokens: [bnb], amount: 8_000n })
    );
  });

  it("unshields and records the amount that actually came out", async () => {
    state.unshield.mockResolvedValue({
      txHash: FINAL,
      receipt: { logs: [finalizedLog(usdt.confidentialAddress, ACCOUNT, 4_000_000n)] },
    });
    const { result } = mount(usdt, "unshield");
    await act(async () =>
      result.current.action.start({ mode: "unshield", token: usdt, amount: 5_000_000n })
    );
    expect(state.unshield).toHaveBeenCalledWith(expect.objectContaining({ amount: 5_000_000n }));
    expect(state.write).not.toHaveBeenCalled();
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({ kind: "unshield", hash: FINAL, amount: 4_000_000n })
    );
  });

  it("turns unshielded BNB back into plain BNB", async () => {
    state.unshield.mockResolvedValue({
      txHash: FINAL,
      receipt: { logs: [finalizedLog(bnb.confidentialAddress, ACCOUNT, 3_000n)] },
    });
    const { result } = mount(bnb, "unshield");
    await act(async () =>
      result.current.action.start({ mode: "unshield", token: bnb, amount: 3_000n })
    );
    expect(state.simulate).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        address: bnb.address,
        functionName: "withdraw",
        args: [3_000n * 10n ** 12n],
      })
    );
  });

  it("records nothing when the finished unshield can't be found", async () => {
    state.unshield.mockResolvedValue({ txHash: FINAL, receipt: { logs: [] } });
    const { result } = mount(usdt, "unshield");
    await act(async () =>
      result.current.action.start({ mode: "unshield", token: usdt, amount: 5n })
    );
    expect(state.record).not.toHaveBeenCalled();
  });

  it("finishes a waiting unshield for the chosen token", async () => {
    state.pending = UNWRAP;
    state.resume.mockResolvedValue({
      txHash: FINAL,
      receipt: { logs: [finalizedLog(usdt.confidentialAddress, ACCOUNT, 2_000_000n)] },
    });
    const { result } = mount();
    expect(result.current.pending).toEqual({ token: usdt, unwrapTxHash: UNWRAP });
    await act(async () => result.current.finishPending.start(UNWRAP, usdt));
    expect(state.resume).toHaveBeenCalledWith(expect.objectContaining({ unwrapTxHash: UNWRAP }));
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({ kind: "unshield", amount: 2_000_000n })
    );
  });

  it("does nothing without a wallet on the right network", async () => {
    state.connection = { status: "connected", address: ACCOUNT, chainId: 1 };
    const { result } = mount();
    await act(async () => result.current.action.start({ mode: "shield", token: usdt, amount: 5n }));
    expect(state.shield).not.toHaveBeenCalled();
  });

  describe("when the wallet can confirm everything at once", () => {
    const raw = 5n * 10n ** BigInt(btc.publicDecimals - btc.decimals);

    const sentCalls = () => {
      const calls: { to: string; data: Hex }[] = batch.sendBatch.mock.calls[0]?.[0] ?? [];
      return calls.map((call) => ({
        to: call.to,
        ...decodeFunctionData({
          abi: call.to === btc.confidentialAddress ? confidentialTokenAbi : erc20Abi,
          data: call.data,
        }),
      }));
    };

    beforeEach(() => {
      batch.canBatch = true;
    });

    it("asks once for the exact approval and the shield, in that order", async () => {
      const { result } = mount(btc);
      await act(async () =>
        result.current.action.start({ mode: "shield", token: btc, amount: 5n })
      );
      expect(state.shield).not.toHaveBeenCalled();
      expect(batch.sendBatch).toHaveBeenCalledTimes(1);
      expect(sentCalls()).toEqual([
        {
          to: btc.address,
          functionName: "approve",
          args: [getAddress(btc.confidentialAddress), raw],
        },
        { to: btc.confidentialAddress, functionName: "wrap", args: [ACCOUNT, raw] },
      ]);
      expect(state.read).toHaveBeenCalledWith(
        {},
        expect.objectContaining({
          address: btc.address,
          functionName: "allowance",
          args: [ACCOUNT, btc.confidentialAddress],
        })
      );
      expect(state.record).toHaveBeenCalledWith(
        ACCOUNT,
        expect.objectContaining({ kind: "shield", hash: "0xba7c4", tokens: [btc], amount: 5n })
      );
    });

    it("clears a smaller old approval first, and skips approving when enough is approved", async () => {
      state.read.mockResolvedValue(1n);
      const { result } = mount(btc);
      await act(async () =>
        result.current.action.start({ mode: "shield", token: btc, amount: 5n })
      );
      expect(sentCalls().map((call) => [call.functionName, call.args?.[1]])).toEqual([
        ["approve", 0n],
        ["approve", raw],
        ["wrap", raw],
      ]);
      batch.sendBatch.mockClear();
      state.read.mockResolvedValue(raw);
      await act(async () =>
        result.current.action.start({ mode: "shield", token: btc, amount: 5n })
      );
      await vi.waitFor(() => expect(batch.sendBatch).toHaveBeenCalledTimes(1));
      expect(sentCalls().map((call) => call.functionName)).toEqual(["wrap"]);
    });

    it("shields BNB in its single step, and uses the step by step path when chosen", async () => {
      const native = mount(bnb);
      await act(async () =>
        native.result.current.action.start({ mode: "shield", token: bnb, amount: 8_000n })
      );
      expect(batch.sendBatch).not.toHaveBeenCalled();
      expect(state.write).toHaveBeenCalledTimes(1);
      const { result } = mount(btc);
      await act(async () =>
        result.current.action.start({ mode: "shield", token: btc, amount: 5n }, "steps")
      );
      expect(batch.sendBatch).not.toHaveBeenCalled();
      expect(state.shield).toHaveBeenCalledWith(
        expect.objectContaining({ amount: raw, approvalStrategy: "exact" })
      );
    });

    it("shows the failure and records nothing when the batch fails", async () => {
      batch.sendBatch.mockRejectedValue(new Error("Batch 0x1 did not go through."));
      const { result } = mount(btc);
      await act(async () =>
        result.current.action.start({ mode: "shield", token: btc, amount: 5n })
      );
      await vi.waitFor(() => expect(result.current.action.status.kind).toBe("failed"));
      expect(state.record).not.toHaveBeenCalled();
    });
  });
});
