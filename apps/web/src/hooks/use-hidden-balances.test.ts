import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appTokens, findToken } from "@/config/tokens";
import { pad, zeroHash } from "viem";
import { useHiddenBalances } from "./use-hidden-balances";

const HELD = pad("0x01");

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens are missing.");

const { ACCOUNT, state } = vi.hoisted(() => {
  const ACCOUNT = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
  return {
    ACCOUNT,
    state: {
      connection: { status: "connected", address: ACCOUNT, chainId: 97 } as {
        status: string;
        address?: string;
        chainId?: number;
      },
      permit: {
        status: "granted",
        grant: vi.fn(),
        granting: false,
        hide: vi.fn(),
        retry: vi.fn(),
      } as {
        status: string;
        grant: () => void;
        granting: boolean;
        hide: () => void;
        retry: () => void;
      },
      balances: {
        data: undefined as undefined | { results: Map<string, bigint>; errors: Map<string, Error> },
        isError: false,
        isPlaceholderData: false,
        refetch: vi.fn(),
      },
      args: null as null | { config: { addresses: string[]; account?: string }; enabled?: boolean },
      handles: undefined as undefined | string[],
      handlesFromBefore: false,
    },
  };
});

vi.mock("wagmi", () => ({
  useConnection: () => state.connection,
  useReadContracts: () => ({
    data: state.handles?.map((result) => ({ status: "success", result })),
    isPlaceholderData: state.handlesFromBefore,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("./use-reveal-permit", () => ({ useRevealPermit: () => state.permit }));
vi.mock("@zama-fhe/react-sdk", () => ({
  useConfidentialBalances: (
    config: { addresses: string[]; account?: string },
    options: { enabled?: boolean }
  ) => {
    state.args = { config, enabled: options.enabled };
    return state.balances;
  },
}));

describe("useHiddenBalances", () => {
  beforeEach(() => {
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    state.permit = {
      status: "granted",
      grant: vi.fn(),
      granting: false,
      hide: vi.fn(),
      retry: vi.fn(),
    };
    state.balances = {
      data: undefined,
      isError: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    };
    state.handles = appTokens.map((_token, index) => (index === 0 ? HELD : zeroHash));
  });

  it("does not judge a new wallet by the previous wallet's tokens", () => {
    state.handles = appTokens.map(() => zeroHash);
    state.handlesFromBefore = true;
    state.permit = { ...state.permit, status: "needed" };
    expect(renderHook(() => useHiddenBalances()).result.current.status).toBe("sealed");
    state.handlesFromBefore = false;
  });

  it("knows a wallet holds nothing without asking it to reveal anything", () => {
    state.handles = appTokens.map(() => zeroHash);
    state.permit = { ...state.permit, status: "needed" };
    expect(renderHook(() => useHiddenBalances()).result.current).toEqual({ status: "empty" });
  });

  it("reads every hidden token for the wallet with its amount", () => {
    state.balances.data = {
      results: new Map([
        [usdt.confidentialAddress.toLowerCase(), 999_000_000n],
        [btc.confidentialAddress, 0n],
      ]),
      errors: new Map(),
    };
    const { result } = renderHook(() => useHiddenBalances());
    expect(state.args?.config).toEqual({
      addresses: appTokens.map((token) => token.confidentialAddress),
      account: ACCOUNT,
    });
    expect(state.args?.enabled).toBe(true);
    expect(result.current).toEqual({
      status: "revealed",
      amounts: new Map([
        ["USDT", 999_000_000n],
        ["BTC", 0n],
      ]),
    });
  });

  it("is absent without a wallet, hidden until allowed, and loading meanwhile", () => {
    state.connection = { status: "disconnected" };
    state.permit = { ...state.permit, status: "unavailable" };
    expect(renderHook(() => useHiddenBalances()).result.current.status).toBe("none");
    expect(state.args?.enabled).toBe(false);
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    const grant = vi.fn();
    state.permit = { status: "needed", grant, granting: false, hide: vi.fn(), retry: vi.fn() };
    expect(renderHook(() => useHiddenBalances()).result.current).toEqual({
      status: "sealed",
      held: new Set(["USDT"]),
      reveal: grant,
      revealing: false,
    });
    state.permit = { ...state.permit, status: "granted" };
    expect(renderHook(() => useHiddenBalances()).result.current.status).toBe("loading");
  });

  it("offers a retry when the balances fail", () => {
    state.balances = { ...state.balances, isError: true };
    const failed = renderHook(() => useHiddenBalances()).result.current;
    if (failed.status !== "failed") throw new Error("Expected a failure.");
    failed.retry();
    expect(state.balances.refetch).toHaveBeenCalledOnce();
  });
});
