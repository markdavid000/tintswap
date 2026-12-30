import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletState } from "@/hooks/use-wallet";
import { findToken } from "@/config/tokens";
import { useFaucet } from "./use-faucet";

const NOW = 1_800_000_000n;
const ACCOUNT = "0x00000000000000000000000000000000000000aa";

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  nextClaims: undefined as bigint[] | undefined,
  drip: undefined as readonly [boolean, readonly [bigint, bigint, bigint, bigint]] | undefined,
  walletBalance: undefined as bigint | undefined,
  faucetBalance: undefined as bigint | undefined,
  placeholder: false,
  simulate: vi.fn(),
  write: vi.fn(),
  wait: vi.fn(),
  relay: vi.fn(),
  balance: vi.fn(),
  fees: vi.fn(),
  refresh: vi.fn(async () => undefined),
  refreshActivity: vi.fn(() => Promise.resolve()),
  recordActivity: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/hooks/use-refresh-hidden-balances", () => ({
  useRefreshHiddenBalances: () => state.refresh,
}));
vi.mock("@/hooks/use-recent-activity", () => ({
  useRefreshActivity: () => state.refreshActivity,
  useRecordActivity: () => state.recordActivity,
}));

vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [],
    connecting: false,
    connect: vi.fn(),
    switchNetwork: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-now", () => ({ useNow: () => NOW }));
vi.mock("@/lib/fee-drip", () => ({ requestFeeDrip: state.relay }));
vi.mock("wagmi", () => ({
  useConfig: () => ({}),
  useReadContracts: ({ contracts }: { contracts: { functionName: string }[] }) => ({
    isPlaceholderData: state.placeholder,
    data: contracts[0]?.functionName === "nextClaimAt" ? state.nextClaims : state.drip,
    refetch: vi.fn(),
  }),
  useBalance: ({ address }: { address?: string }) => ({
    isPlaceholderData: state.placeholder,
    data:
      address === ACCOUNT
        ? state.walletBalance === undefined
          ? undefined
          : { value: state.walletBalance }
        : state.faucetBalance === undefined
          ? undefined
          : { value: state.faucetBalance },
    refetch: vi.fn(),
  }),
}));
vi.mock("wagmi/actions", () => ({
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  getBalance: state.balance,
  estimateFeesPerGas: state.fees,
}));

const TOKENS = 13;
const DRIP_SETTINGS = [
  5_000_000_000_000_000n,
  250_000_000_000_000_000n,
  2_000_000_000_000_000n,
  0n,
] as const;

describe("useFaucet", () => {
  beforeEach(() => {
    state.wallet = { status: "connected", address: ACCOUNT };
    state.nextClaims = Array.from({ length: TOKENS }, () => 0n);
    state.drip = [false, DRIP_SETTINGS];
    state.walletBalance = 1_000_000_000_000_000_000n;
    state.faucetBalance = 100_000_000_000_000_000n;
    state.simulate
      .mockReset()
      .mockImplementation((_config, request) => Promise.resolve({ request }));
    state.write.mockReset().mockResolvedValue("0xabc");
    state.wait.mockReset().mockResolvedValue({ status: "success" });
    state.relay.mockReset().mockResolvedValue({ kind: "sent" });
    state.balance.mockReset().mockResolvedValue({ value: 1n });
    state.fees.mockReset().mockResolvedValue({
      maxFeePerGas: 110_000_000n,
      maxPriorityFeePerGas: 110_000_000n,
    });
  });

  it("lets a visitor pick tokens, then asks them to connect, and hides the fee top-up", () => {
    state.wallet = { status: "disconnected" };
    const { result } = renderHook(() => useFaucet());
    expect(result.current.fee).toBe("hidden");
    expect(result.current.rows.every((row) => row.state.kind === "ready")).toBe(true);
    expect(result.current.bar).toBeNull();
    const usdt = findToken("USDT");
    if (!usdt) throw new Error("USDT is missing.");
    act(() => result.current.toggle(usdt));
    expect(result.current.bar).toEqual({ kind: "connect", count: 1 });
    act(() => result.current.press());
    expect(result.current.connectOpen).toBe(true);
    expect(state.simulate).not.toHaveBeenCalled();
  });

  it("waits for the claim times before offering anything", () => {
    state.nextClaims = undefined;
    const { result } = renderHook(() => useFaucet());
    expect(result.current.loading).toBe(true);
    expect(result.current.rows.every((row) => row.state.kind === "loading")).toBe(true);
  });

  it("selects only ready tokens, and counts what is ready", () => {
    state.nextClaims = Array.from({ length: TOKENS }, (_, index) => (index < 3 ? 0n : NOW + 60n));
    const { result } = renderHook(() => useFaucet());
    expect(result.current.readyCount).toBe(3);
    const waiting = result.current.rows[5]?.token;
    if (!waiting) throw new Error("Row 5 is missing.");
    act(() => result.current.toggle(waiting));
    expect(result.current.bar).toBeNull();
    act(() => result.current.selectReady());
    expect(result.current.rows.filter((row) => row.selected)).toHaveLength(3);
    expect(result.current.bar).toEqual({ kind: "claim", count: 3 });
    act(() => result.current.clearSelection());
    expect(result.current.bar).toBeNull();
  });

  it("toggles a token on and off", () => {
    const usdt = findToken("USDT");
    if (!usdt) throw new Error("USDT is missing.");
    const { result } = renderHook(() => useFaucet());
    act(() => result.current.toggle(usdt));
    expect(result.current.rows.find((row) => row.token.key === "USDT")?.selected).toBe(true);
    act(() => result.current.toggle(usdt));
    expect(result.current.rows.find((row) => row.token.key === "USDT")?.selected).toBe(false);
  });

  it("claims the selected tokens in one go, hidden by default, then clears the selection", async () => {
    const { result } = renderHook(() => useFaucet());
    act(() => result.current.selectReady());
    await act(async () => result.current.press());
    const request = state.simulate.mock.calls[0]?.[1];
    expect(request.functionName).toBe("claimMany");
    expect(request.args[0]).toHaveLength(TOKENS);
    expect(request.args[1]).toBe(true);
    expect(request.account).toBe(ACCOUNT);
    expect(state.wait).toHaveBeenCalledWith({}, { hash: "0xabc" });
    expect(result.current.bar).toBeNull();
  });

  it("claims a single selected token hidden or visible, as chosen", async () => {
    const usdt = findToken("USDT");
    if (!usdt) throw new Error("USDT is missing.");
    const { result } = renderHook(() => useFaucet());
    act(() => result.current.toggle(usdt));
    await act(async () => result.current.press());
    expect(state.simulate.mock.calls[0]?.[1]).toMatchObject({
      functionName: "claimConfidential",
      args: [usdt.address],
    });
    act(() => result.current.setMode("visible"));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 600)));
    act(() => result.current.toggle(usdt));
    await act(async () => result.current.press());
    expect(state.simulate.mock.calls[1]?.[1]).toMatchObject({ functionName: "claim" });
  });

  it("asks the wallet for the network's own fee, so it doesn't overcharge", async () => {
    const { result } = renderHook(() => useFaucet());
    act(() => result.current.selectReady());
    await act(async () => result.current.press());
    expect(state.write.mock.calls[0]?.[1]).toMatchObject({
      functionName: "claimMany",
      maxFeePerGas: 110_000_000n,
      maxPriorityFeePerGas: 110_000_000n,
    });
  });

  it("refreshes the hidden balances of the tokens just claimed", async () => {
    state.refresh.mockClear();
    const usdt = findToken("USDT");
    if (!usdt) throw new Error("USDT is missing.");
    const { result } = renderHook(() => useFaucet());
    act(() => result.current.toggle(usdt));
    await act(async () => result.current.press());
    expect(state.refresh).toHaveBeenCalledWith([usdt]);
  });

  it("checks the claim without a fee price, so a wallet with little test BNB isn't refused", async () => {
    const { result } = renderHook(() => useFaucet());
    act(() => result.current.selectReady());
    await act(async () => result.current.press());
    expect(state.simulate.mock.calls[0]?.[1]).not.toHaveProperty("maxFeePerGas");
    expect(state.simulate.mock.calls[0]?.[1]).not.toHaveProperty("maxPriorityFeePerGas");
  });

  it("offers the fee top-up only to a wallet that needs it, and sends it with nothing to confirm", async () => {
    const { result, rerender } = renderHook(() => useFaucet());
    expect(result.current.fee).toBe("hidden");
    state.walletBalance = 0n;
    rerender();
    expect(result.current.fee).toBe("offer");
    await act(async () => result.current.topUp());
    expect(state.relay).toHaveBeenCalledWith(ACCOUNT);
    expect(state.simulate).not.toHaveBeenCalled();
    state.faucetBalance = 0n;
    rerender();
    expect(result.current.fee).toBe("unavailable");
  });

  it("falls back to asking the wallet when our server can't send, if the wallet can pay the fee", async () => {
    state.walletBalance = 1n;
    state.relay.mockResolvedValue({ kind: "unavailable" });
    const { result } = renderHook(() => useFaucet());
    await act(async () => result.current.topUp());
    expect(state.simulate.mock.calls[0]?.[1]).toMatchObject({ functionName: "claimFeeDrip" });
  });

  it("does not ask an empty wallet to pay when our server can't send", async () => {
    state.walletBalance = 0n;
    state.balance.mockResolvedValue({ value: 0n });
    state.relay.mockResolvedValue({ kind: "unavailable" });
    const { result } = renderHook(() => useFaucet());
    await act(async () => result.current.topUp());
    expect(state.simulate).not.toHaveBeenCalled();
  });

  it("checks the wallet's balance afresh before asking it to pay, not a balance shown from before", async () => {
    state.walletBalance = 1n;
    state.balance.mockResolvedValue({ value: 0n });
    state.relay.mockResolvedValue({ kind: "unavailable" });
    const { result } = renderHook(() => useFaucet());
    await act(async () => result.current.topUp());
    expect(state.balance).toHaveBeenCalledWith({}, { address: ACCOUNT });
    expect(state.simulate).not.toHaveBeenCalled();
  });

  it("treats readings carried over from another wallet as still loading", () => {
    state.placeholder = true;
    const { result } = renderHook(() => useFaucet());
    expect(result.current.fee).toBe("loading");
    expect(result.current.loading).toBe(true);
    state.placeholder = false;
  });
});
