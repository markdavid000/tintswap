import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_STORAGE_KEY } from "@/lib/guest-key";
import { useGuestAccount } from "./use-guest-account";

const ADDRESS = "0x00000000000000000000000000000000000000a1";
const KEY = `0x${"1".repeat(64)}`;

const copy = {
  starting: "Starting",
  started: "Started",
  funded: "Funded",
  unfunded: "Unfunded",
  forgetting: "Forgetting",
  forgotten: "Forgotten",
};

const notify = vi.hoisted(() => ({
  loading: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
}));
const wagmi = vi.hoisted(() => ({
  connect: vi.fn(),
  disconnect: vi.fn(),
}));
const drip = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/lib/fee-drip", () => ({ requestFeeDrip: drip.request }));
vi.mock("wagmi", () => ({
  useConnectors: () => [{ id: "tintswap-guest", name: "Test account" }],
  useConnect: () => ({ mutateAsync: wagmi.connect }),
  useDisconnect: () => ({ mutateAsync: wagmi.disconnect }),
}));

async function settle() {
  await act(async () => {
    await vi.runAllTimersAsync();
  });
}

describe("useGuestAccount", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    Object.values(notify).forEach((fn) => fn.mockClear());
    wagmi.connect.mockReset().mockImplementation(() => {
      window.localStorage.setItem(GUEST_STORAGE_KEY, KEY);
      return Promise.resolve({ accounts: [ADDRESS], chainId: 97 });
    });
    wagmi.disconnect.mockReset().mockResolvedValue(undefined);
    drip.request.mockReset().mockResolvedValue({ kind: "sent" });
  });

  it("asks for free test BNB once, on the first connect", async () => {
    const { result } = renderHook(() => useGuestAccount(copy));
    act(() => result.current.start());
    await settle();
    expect(wagmi.connect).toHaveBeenCalledWith(
      expect.objectContaining({
        chainId: 97,
        connector: expect.objectContaining({ id: "tintswap-guest" }),
      })
    );
    expect(drip.request).toHaveBeenCalledTimes(1);
    expect(drip.request).toHaveBeenCalledWith(ADDRESS);
    expect(notify.success).toHaveBeenLastCalledWith(copy.funded, { id: "guest-start" });

    act(() => result.current.start());
    await settle();
    expect(wagmi.connect).toHaveBeenCalledTimes(2);
    expect(drip.request).toHaveBeenCalledTimes(1);
    expect(notify.success).toHaveBeenLastCalledWith(copy.started, { id: "guest-start" });
  });

  it("points to the official faucet when free BNB can't be sent", async () => {
    drip.request.mockResolvedValue({ kind: "refused", errorName: "FeeDripDailyCapReached" });
    const { result } = renderHook(() => useGuestAccount(copy));
    act(() => result.current.start());
    await settle();
    expect(notify.info).toHaveBeenCalledWith(copy.unfunded, { id: "guest-start" });
  });

  it("still connects when the free BNB request breaks", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    drip.request.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useGuestAccount(copy));
    act(() => result.current.start());
    await settle();
    expect(notify.info).toHaveBeenCalledWith(copy.unfunded, { id: "guest-start" });
    expect(notify.error).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it("shows an error when connecting fails", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    wagmi.connect.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useGuestAccount(copy));
    act(() => result.current.start());
    await settle();
    expect(drip.request).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalled();
    logged.mockRestore();
  });

  it("disconnects and deletes the key when forgotten", async () => {
    window.localStorage.setItem(GUEST_STORAGE_KEY, KEY);
    const { result } = renderHook(() => useGuestAccount(copy));
    act(() => result.current.forget());
    expect(result.current.forgetting).toBe(true);
    await settle();
    expect(wagmi.disconnect).toHaveBeenCalled();
    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).toBeNull();
    expect(notify.success).toHaveBeenCalledWith(copy.forgotten, { id: "guest-forget" });
  });

  it("keeps the key when disconnecting fails", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    window.localStorage.setItem(GUEST_STORAGE_KEY, KEY);
    wagmi.disconnect.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useGuestAccount(copy));
    act(() => result.current.forget());
    await settle();
    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).toBe(KEY);
    logged.mockRestore();
  });
});
