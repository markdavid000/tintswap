import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useHiddenBalance } from "./use-hidden-balance";

const usdt = findToken("USDT");
if (!usdt) throw new Error("USDT is missing.");

const { ACCOUNT, state } = vi.hoisted(() => {
  const ACCOUNT = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
  return {
    ACCOUNT,
    state: {
      permit: { status: "granted", grant: vi.fn(), granting: false, retry: vi.fn() } as {
        status: string;
        grant: () => void;
        granting: boolean;
        retry: () => void;
      },
      balance: {
        data: 1_000_000_000n as bigint | undefined,
        isError: false,
        isPlaceholderData: false,
        refetch: vi.fn(),
      },
      balanceArgs: null as null | {
        config: { address: string; account: string | undefined };
        options: { enabled?: boolean };
      },
      connection: { status: "connected", address: ACCOUNT, chainId: 97 } as {
        status: string;
        address?: string;
        chainId?: number;
      },
    },
  };
});

vi.mock("wagmi", () => ({ useConnection: () => state.connection }));
vi.mock("./use-reveal-permit", () => ({ useRevealPermit: () => state.permit }));
vi.mock("@zama-fhe/react-sdk", () => ({
  useConfidentialBalance: (
    config: { address: string; account: string | undefined },
    options: { enabled?: boolean }
  ) => {
    state.balanceArgs = { config, options };
    return state.balance;
  },
}));

describe("useHiddenBalance", () => {
  beforeEach(() => {
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    state.permit = { status: "granted", grant: vi.fn(), granting: false, retry: vi.fn() };
    state.balance = {
      data: 1_000_000_000n,
      isError: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    };
  });

  it("reads the hidden token's balance for the connected wallet and shows it once revealed", () => {
    const { result } = renderHook(() => useHiddenBalance(usdt));
    expect(state.balanceArgs?.config).toEqual({
      address: usdt.confidentialAddress,
      account: ACCOUNT,
    });
    expect(state.balanceArgs?.options.enabled).toBe(true);
    expect(result.current).toEqual({ status: "revealed", amount: 1_000_000_000n });
  });

  it("is absent without a token or a wallet, and reads nothing", () => {
    expect(renderHook(() => useHiddenBalance(null)).result.current.status).toBe("none");
    state.connection = { status: "disconnected" };
    state.permit = { ...state.permit, status: "unavailable" };
    expect(renderHook(() => useHiddenBalance(usdt)).result.current.status).toBe("none");
    expect(state.balanceArgs?.options.enabled).toBe(false);
  });

  it("stays hidden until the wallet allows revealing, and offers the reveal", () => {
    const grant = vi.fn();
    state.permit = { status: "needed", grant, granting: false, retry: vi.fn() };
    const { result } = renderHook(() => useHiddenBalance(usdt));
    expect(state.balanceArgs?.options.enabled).toBe(false);
    expect(result.current).toEqual({ status: "sealed", reveal: grant, revealing: false });
  });

  it("is loading while the permission is checked or a fresh balance is read", () => {
    state.permit = { ...state.permit, status: "checking" };
    expect(renderHook(() => useHiddenBalance(usdt)).result.current.status).toBe("loading");
    state.permit = { ...state.permit, status: "granted" };
    state.balance = { ...state.balance, isPlaceholderData: true };
    expect(renderHook(() => useHiddenBalance(usdt)).result.current.status).toBe("loading");
  });

  it("offers a retry when the permission check or the reveal fails", () => {
    const retryPermit = vi.fn();
    state.permit = { status: "failed", grant: vi.fn(), granting: false, retry: retryPermit };
    const failedPermit = renderHook(() => useHiddenBalance(usdt)).result.current;
    if (failedPermit.status !== "failed") throw new Error("Expected a failure.");
    failedPermit.retry();
    expect(retryPermit).toHaveBeenCalledOnce();
    state.permit = { ...state.permit, status: "granted" };
    state.balance = { ...state.balance, data: undefined, isError: true };
    const failedRead = renderHook(() => useHiddenBalance(usdt)).result.current;
    if (failedRead.status !== "failed") throw new Error("Expected a failure.");
    failedRead.retry();
    expect(state.balance.refetch).toHaveBeenCalledOnce();
  });

  it("keeps even a zero balance hidden until revealed", () => {
    state.permit = { status: "needed", grant: vi.fn(), granting: false, retry: vi.fn() };
    expect(renderHook(() => useHiddenBalance(usdt)).result.current.status).toBe("sealed");
  });
});
