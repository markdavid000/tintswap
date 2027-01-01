import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { trackWalletSession } from "@/lib/wallet-session";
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
  config: {},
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
  useConfig: () => wagmi.config,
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
    wagmi.config = {};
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

  describe("before the wallet has come back after a reload", () => {
    type Status = "connected" | "connecting" | "disconnected" | "reconnecting";

    function pendingSession() {
      let report: (status: Status) => void = () => {};
      const config = {
        subscribe: (_select: unknown, listener: (status: Status) => void) => {
          report = listener;
          return () => {};
        },
      };
      trackWalletSession(config);
      wagmi.config = config;
      return (status: Status) => act(() => report(status));
    }

    it("reports loading, not disconnected, while wagmi has not tried to reconnect yet", () => {
      pendingSession();
      const { result } = renderHook(() => useWallet(copy));
      expect(result.current.state).toEqual({ status: "loading" });
    });

    it("keeps loading while wagmi reconnects", () => {
      const report = pendingSession();
      const { result } = renderHook(() => useWallet(copy));
      wagmi.connection = { status: "reconnecting" };
      report("reconnecting");
      expect(result.current.state).toEqual({ status: "loading" });
    });

    it("says disconnected once the reconnect found no wallet", () => {
      const report = pendingSession();
      const { result } = renderHook(() => useWallet(copy));
      report("connecting");
      report("disconnected");
      expect(result.current.state).toEqual({ status: "disconnected" });
    });

    it("shows the address once the reconnect brought the wallet back", () => {
      const report = pendingSession();
      const { result } = renderHook(() => useWallet(copy));
      wagmi.connection = {
        status: "connected",
        address: "0x00000000000000000000000000000000000000a1",
        chainId: 97,
        connector: { id: "io.metamask", name: "MetaMask" },
      };
      report("connected");
      expect(result.current.state).toEqual({
        status: "connected",
        address: "0x00000000000000000000000000000000000000a1",
      });
    });

    it("brings the test account back the same way", () => {
      const report = pendingSession();
      const { result } = renderHook(() => useWallet(copy));
      expect(result.current.state).toEqual({ status: "loading" });
      wagmi.connection = {
        status: "connected",
        address: "0x00000000000000000000000000000000000000a1",
        chainId: 97,
        connector: { id: "tintswap-guest", name: "Test account" },
      };
      report("connected");
      expect(result.current.isGuest).toBe(true);
      expect(result.current.state.status).toBe("connected");
    });
  });
});
