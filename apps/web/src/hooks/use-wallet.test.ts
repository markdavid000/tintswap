import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useWallet } from "./use-wallet";

const copy = {
  browserWallet: "Browser wallet",
  connecting: "Connecting",
  connected: "Connected",
  switching: "Switching",
  switched: "Switched",
  disconnecting: "Disconnecting",
  disconnected: "Disconnected",
  confirmInWallet: "Confirm",
};

const notify = vi.hoisted(() => ({
  loading: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
}));
const wagmi = vi.hoisted(() => ({
  connect: vi.fn(() => Promise.resolve()),
  disconnect: vi.fn(() => Promise.resolve()),
  switchChain: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("wagmi", () => ({
  useConnection: () => ({ status: "disconnected" }),
  useConnectors: () => [{ id: "io.metamask", name: "MetaMask", icon: undefined }],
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
});
