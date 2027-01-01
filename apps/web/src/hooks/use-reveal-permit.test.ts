import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appTokens } from "@/config/tokens";
import { useRevealPermit } from "./use-reveal-permit";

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
      has: {
        data: false as boolean | undefined,
        isError: false,
        isPlaceholderData: false,
        refetch: vi.fn(),
      },
      hasConfig: null as { contractAddresses: string[] } | null,
      grant: vi.fn(async (_addresses: string[]) => undefined),
      revoke: vi.fn(async (_addresses: string[]) => undefined),
    },
  };
});

vi.mock("wagmi", () => ({ useConnection: () => state.connection }));
vi.mock("@zama-fhe/react-sdk", () => ({
  useHasPermit: (config: { contractAddresses: string[] }) => {
    state.hasConfig = config;
    return state.has;
  },
  useGrantPermit: () => ({ mutateAsync: state.grant }),
  useRevokePermits: () => ({ mutateAsync: state.revoke }),
}));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

describe("useRevealPermit", () => {
  beforeEach(() => {
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    state.has = { data: false, isError: false, isPlaceholderData: false, refetch: vi.fn() };
    state.grant.mockClear();
  });

  it("covers every hidden token in one request", () => {
    renderHook(() => useRevealPermit());
    expect(state.hasConfig?.contractAddresses).toEqual(
      appTokens.map((token) => token.confidentialAddress)
    );
  });

  it("is unavailable without a wallet on the right network", () => {
    state.connection = { status: "disconnected" };
    expect(renderHook(() => useRevealPermit()).result.current.status).toBe("unavailable");
    state.connection = { status: "connected", address: ACCOUNT, chainId: 1 };
    expect(renderHook(() => useRevealPermit()).result.current.status).toBe("unavailable");
  });

  it("reports checking, needed, granted and failed", () => {
    state.has = { data: undefined, isError: false, isPlaceholderData: false, refetch: vi.fn() };
    const { result, rerender } = renderHook(() => useRevealPermit());
    expect(result.current.status).toBe("checking");
    state.has = { data: true, isError: false, isPlaceholderData: false, refetch: vi.fn() };
    rerender();
    expect(result.current.status).toBe("granted");
    state.has = { data: undefined, isError: true, isPlaceholderData: false, refetch: vi.fn() };
    rerender();
    expect(result.current.status).toBe("failed");
    result.current.retry();
    expect(state.has.refetch).toHaveBeenCalledOnce();
  });

  it("asks the wallet once for every hidden token when granted", async () => {
    const { result } = renderHook(() => useRevealPermit());
    expect(result.current.status).toBe("needed");
    await act(async () => result.current.grant());
    expect(state.grant).toHaveBeenCalledWith(appTokens.map((token) => token.confidentialAddress));
  });

  it("hides every balance again by forgetting the permission for every hidden token", async () => {
    state.has = { data: true, isError: false, isPlaceholderData: false, refetch: vi.fn() };
    const { result } = renderHook(() => useRevealPermit());
    await act(async () => result.current.hide());
    expect(state.revoke).toHaveBeenCalledWith(appTokens.map((token) => token.confidentialAddress));
    expect(state.has.refetch).toHaveBeenCalled();
  });

  it("never trusts another wallet's answer while switching wallets", () => {
    state.has = { data: true, isError: false, isPlaceholderData: true, refetch: vi.fn() };
    expect(renderHook(() => useRevealPermit()).result.current.status).toBe("checking");
  });

  it("also covers extra books such as limit orders when asked", async () => {
    const book = "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const;
    const { result } = renderHook(() => useRevealPermit([book]));
    const expected = [...appTokens.map((token) => token.confidentialAddress), book];
    expect(state.hasConfig?.contractAddresses).toEqual(expected);
    await act(async () => result.current.grant());
    expect(state.grant).toHaveBeenCalledWith(expected);
  });
});
