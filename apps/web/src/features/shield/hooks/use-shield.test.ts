import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { bscTestnetDeployment, confidentialTokenAbi } from "@tintswap/contracts";
import { createElement, type ReactNode } from "react";
import { encodeAbiParameters, encodeEventTopics } from "viem";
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

vi.mock("wagmi", () => ({ useConfig: () => ({}), useConnection: () => state.connection }));
vi.mock("wagmi/actions", () => ({
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: state.fees,
}));
vi.mock("@zama-fhe/react-sdk", () => ({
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
});
