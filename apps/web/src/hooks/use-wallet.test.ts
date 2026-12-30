import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useWallet } from "./use-wallet";

const copy = {
  browserWallet: "Browser wallet",
  guestAccount: "Test account in this browser",
  connecting: "Connecting",
  connected: "Connected",
  switching: "Switching",
  switched: "Switched",
  disconnecting: "Disconnecting",
  disconnected: "Disconnected",
  confirmInWallet: "Confirm",
  guest: {
    starting: "Starting",
    started: "Started",
    funded: "Funded",
    unfunded: "Unfunded",
    forgetting: "Forgetting",
    forgotten: "Forgotten",
  },
};

const notify = vi.hoisted(() => ({
  loading: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
}));
const wagmi = vi.hoisted(() => ({
  connect: vi.fn(() => Promise.resolve({ accounts: [], chainId: 97 })),
  disconnect: vi.fn(() => Promise.resolve()),
  switchChain: vi.fn(() => Promise.resolve()),
  connection: { status: "disconnected" } as {
    status: string;
    address?: string;
    chainId?: number;
    connector?: { id: string; name: string; icon?: string };
  },
}));

vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/lib/fee-drip", () => ({ requestFeeDrip: vi.fn() }));
vi.mock("wagmi", () => ({
  useConnection: () => wagmi.connection,
  useConnectors: () => [
    { id: "io.metamask", name: "MetaMask", icon: undefined },
    { id: "tintswap-guest", name: "Test account", icon: undefined },
  ],
  useConnect: () => ({ mutateAsync: wagmi.connect }),
  useDisconnect: () => ({ mutateAsync: wagmi.disconnect }),
  useSwitchChain: () => ({ mutateAsync: wagmi.switchChain }),
}));

async function settle() {
  await act(async () => {
    await vi.runAllTimersAsync();
  });
}

describe("useWallet", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    wagmi.connection = { status: "disconnected" };
    Object.values(notify).forEach((fn) => fn.mockClear());
  });

  it("confirms a connection with a toast", async () => {
    const { result } = renderHook(() => useWallet(copy));
    act(() => result.current.connect("io.metamask"));
    await settle();
    expect(wagmi.connect).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith(copy.connected, {
      id: "wallet-connect",
    });
  });

  it("confirms a disconnection with a toast", async () => {
    const { result } = renderHook(() => useWallet(copy));
    act(() => result.current.disconnect());
    await settle();
    expect(wagmi.disconnect).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith(copy.disconnected, {
      id: "wallet-disconnect",
    });
  });

  it("confirms a network switch with a toast", async () => {
    const { result } = renderHook(() => useWallet(copy));
    act(() => result.current.switchNetwork());
    await settle();
    expect(notify.success).toHaveBeenCalledWith(copy.switched, {
      id: "wallet-switch",
    });
  });

  it("keeps the test account out of the wallet list", () => {
    const { result } = renderHook(() => useWallet(copy));
    expect(result.current.wallets.map((wallet) => wallet.id)).toEqual(["io.metamask"]);
    expect(result.current.isGuest).toBe(false);
  });

  it("names a connected test account in plain words", () => {
    wagmi.connection = {
      status: "connected",
      address: "0x00000000000000000000000000000000000000a1",
      chainId: 97,
      connector: { id: "tintswap-guest", name: "Test account" },
    };
    const { result } = renderHook(() => useWallet(copy));
    expect(result.current.isGuest).toBe(true);
    expect(result.current.activeWallet).toEqual({ name: copy.guestAccount, icon: null });
  });

  it("starts the test account through the same connect call", async () => {
    const { result } = renderHook(() => useWallet(copy));
    act(() => result.current.connect("tintswap-guest"));
    await settle();
    expect(wagmi.connect).toHaveBeenLastCalledWith(
      expect.objectContaining({ connector: expect.objectContaining({ id: "tintswap-guest" }) })
    );
    expect(notify.success).toHaveBeenCalledWith(copy.guest.started, { id: "guest-start" });
  });
});
