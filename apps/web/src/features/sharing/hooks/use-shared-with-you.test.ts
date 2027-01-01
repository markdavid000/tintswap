import { act, renderHook } from "@testing-library/react";
import { NotEntitledError, WILDCARD_CONTRACT } from "@zama-fhe/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import type { BalanceCodes } from "@/hooks/use-balance-codes";
import type { WalletState } from "@/hooks/use-wallet";
import { errorCopy } from "@/lib/copy";
import { useSharedWithYou } from "./use-shared-with-you";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const ME = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const;
const CLIENT = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
const USDT_CODE = `0x${"aa".repeat(32)}` as const;
const BTC_CODE = `0x${"bb".repeat(32)}` as const;
const CONNECTED: WalletState = { status: "connected", address: ME };

const state = vi.hoisted(() => ({
  status: {
    data: undefined as undefined | { isActive: boolean; expiryTimestamp: bigint },
    isError: false,
    refetch: vi.fn(),
  },
  statusConfig: null as null | { delegatorAddress?: string; delegateAddress?: string },
  codes: { status: "none" } as BalanceCodes,
  codesFor: undefined as string | null | undefined,
  reveal: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/hooks/use-zama", () => ({
  useDelegationStatus: (config: { delegatorAddress?: string; delegateAddress?: string }) => {
    state.statusConfig = config;
    return state.status;
  },
  useDelegatedDecryptValues: () => ({ mutateAsync: state.reveal }),
}));
vi.mock("@/hooks/use-balance-codes", () => ({
  useBalanceCodes: (account: string | null) => {
    state.codesFor = account;
    return state.codes;
  },
}));
vi.mock("@/lib/notify", () => ({
  notify: {
    loading: vi.fn(),
    success: vi.fn(),
    error: state.error,
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));

describe("useSharedWithYou", () => {
  beforeEach(() => {
    state.status = { data: undefined, isError: false, refetch: vi.fn() };
    state.codes = { status: "none" };
    state.reveal.mockReset();
    state.error.mockClear();
  });

  it("guides the address before checking anything", () => {
    const { result } = renderHook(() => useSharedWithYou(CONNECTED));
    expect(result.current.button).toBe("enter-address");
    act(() => result.current.setText("0x12"));
    expect(result.current.button).toBe("bad-address");
    act(() => result.current.setText(ME));
    expect(result.current.button).toBe("self");
    expect(result.current.owner).toBeNull();
  });

  it("waits for the wallet to come back after a reload instead of asking to connect", () => {
    const { result } = renderHook(() => useSharedWithYou({ status: "loading" }));
    act(() => result.current.setText(CLIENT));
    expect(result.current.button).toBe("checking-wallet");
  });

  it("asks for a wallet or the right network first", () => {
    const { result, rerender } = renderHook(({ wallet }) => useSharedWithYou(wallet), {
      initialProps: { wallet: { status: "disconnected" } as WalletState },
    });
    act(() => result.current.setText(CLIENT));
    expect(result.current.button).toBe("connect");
    rerender({ wallet: { status: "wrong-network", address: ME } });
    expect(result.current.button).toBe("switch");
  });

  it("checks access, says when there is none, and reads nothing", () => {
    const { result, rerender } = renderHook(() => useSharedWithYou(CONNECTED));
    act(() => result.current.setText(CLIENT.toLowerCase()));
    expect(state.statusConfig).toEqual({
      contractAddress: WILDCARD_CONTRACT,
      delegatorAddress: CLIENT,
      delegateAddress: ME,
    });
    expect(result.current.button).toBe("checking");
    state.status = {
      data: { isActive: false, expiryTimestamp: 0n },
      isError: false,
      refetch: vi.fn(),
    };
    rerender();
    expect(result.current.access).toEqual({ status: "none" });
    expect(result.current.button).toBe("no-access");
    expect(state.codesFor).toBeNull();
  });

  it("offers a retry when the access check fails", () => {
    const refetch = vi.fn();
    state.status = { data: undefined, isError: true, refetch };
    const { result } = renderHook(() => useSharedWithYou(CONNECTED));
    act(() => result.current.setText(CLIENT));
    expect(result.current.button).toBe("check-failed");
    act(() => result.current.press());
    expect(refetch).toHaveBeenCalled();
  });

  it("reveals a client's balances while access is active", async () => {
    state.status = {
      data: { isActive: true, expiryTimestamp: 1_900_000_000n },
      isError: false,
      refetch: vi.fn(),
    };
    state.codes = {
      status: "ready",
      held: [
        { token: usdt, code: USDT_CODE },
        { token: btc, code: BTC_CODE },
      ],
    };
    state.reveal.mockResolvedValue({ [USDT_CODE]: 12_000_000n, [BTC_CODE]: 5_000n });
    const { result } = renderHook(() => useSharedWithYou(CONNECTED));
    act(() => result.current.setText(CLIENT));
    expect(state.codesFor).toBe(CLIENT);
    expect(result.current.button).toBe("reveal");
    expect(result.current.revealed).toBeNull();
    await act(async () => result.current.press());
    expect(state.reveal).toHaveBeenCalledWith({
      delegatorAddress: CLIENT,
      encryptedInputs: [
        { encryptedValue: USDT_CODE, contractAddress: usdt.confidentialAddress },
        { encryptedValue: BTC_CODE, contractAddress: btc.confidentialAddress },
      ],
    });
    expect(result.current.revealed).toEqual(
      new Map([
        ["USDT", 12_000_000n],
        ["BTC", 5_000n],
      ])
    );
    act(() => result.current.setText(""));
    expect(result.current.revealed).toBeNull();
  });

  it("explains a refused reveal in plain words", async () => {
    state.status = {
      data: { isActive: true, expiryTimestamp: 1_900_000_000n },
      isError: false,
      refetch: vi.fn(),
    };
    state.codes = { status: "ready", held: [{ token: usdt, code: USDT_CODE }] };
    state.reveal.mockRejectedValue(
      new NotEntitledError({
        encryptedValue: USDT_CODE,
        contractAddress: usdt.confidentialAddress,
        account: CLIENT,
      })
    );
    const { result } = renderHook(() => useSharedWithYou(CONNECTED));
    act(() => result.current.setText(CLIENT));
    await act(async () => result.current.press());
    expect(result.current.revealed).toBeNull();
    expect(state.error).toHaveBeenCalledWith(errorCopy.sharingRefusals.NOT_ENTITLED, {
      id: "shared-reveal",
    });
  });
});
