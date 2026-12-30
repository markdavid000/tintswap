import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useSend } from "./use-send";

const usdt = findToken("USDT");
if (!usdt) throw new Error("USDT missing");

const HASH = `0x${"fe".repeat(32)}` as const;
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const;

const { ACCOUNT, state } = vi.hoisted(() => {
  const ACCOUNT = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
  return {
    ACCOUNT,
    state: {
      chainId: 97,
      transfer: vi.fn(),
      refresh: vi.fn(async () => undefined),
      record: vi.fn(() => Promise.resolve()),
      error: vi.fn(),
    },
  };
});

vi.mock("wagmi", () => ({
  useConnection: () => ({ status: "connected", address: ACCOUNT, chainId: state.chainId }),
}));
vi.mock("@zama-fhe/react-sdk", () => ({
  useConfidentialTransfer: () => ({ mutateAsync: state.transfer }),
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

const PLAN = { token: usdt, amount: 5_000_000n, to: FRIEND };

describe("useSend", () => {
  beforeEach(() => {
    state.chainId = 97;
    state.transfer.mockReset().mockResolvedValue({ txHash: HASH, receipt: { logs: [] } });
    state.refresh.mockClear();
    state.record.mockClear();
    state.error.mockClear();
  });

  it("sends the hidden amount, refreshes the balance and records the send", async () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useSend(usdt, onDone));
    await act(async () => result.current.start(PLAN));
    expect(state.transfer).toHaveBeenCalledWith(
      expect.objectContaining({ to: FRIEND, amount: 5_000_000n })
    );
    expect(state.refresh).toHaveBeenCalledWith([usdt]);
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({
        kind: "send",
        hash: HASH,
        tokens: [usdt],
        amount: 5_000_000n,
        to: FRIEND,
      })
    );
    expect(onDone).toHaveBeenCalledWith({ ...PLAN, receipt: HASH });
  });

  it("records nothing when the send fails", async () => {
    state.transfer.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useSend(usdt));
    await act(async () => result.current.start(PLAN));
    expect(state.record).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalled();
  });

  it("does nothing on the wrong network", async () => {
    state.chainId = 1;
    const { result } = renderHook(() => useSend(usdt));
    await act(async () => result.current.start(PLAN));
    expect(state.transfer).not.toHaveBeenCalled();
  });
});
