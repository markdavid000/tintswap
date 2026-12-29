import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { layoutCopy } from "./copy";
import { useWalletMenu } from "./use-wallet-menu";

const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/hooks/use-wallet", () => ({ useWallet: () => ({ state: { status: "disconnected" } }) }));

const ADDRESS = "0x00000000000000000000000000000000000000a1";

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("useWalletMenu", () => {
  beforeEach(() => {
    notify.success.mockClear();
    notify.error.mockClear();
  });

  it("confirms when the address is copied", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard(writeText);
    const { result } = renderHook(() => useWalletMenu());
    await act(async () => result.current.copyAddress(ADDRESS));
    expect(writeText).toHaveBeenCalledWith(ADDRESS);
    expect(notify.success).toHaveBeenCalledWith(layoutCopy.copied, { id: "address-copied" });
  });

  it("says so when the browser refuses to copy", async () => {
    stubClipboard(() =>
      Promise.reject(new DOMException("Document is not focused.", "NotAllowedError"))
    );
    const { result } = renderHook(() => useWalletMenu());
    await act(async () => result.current.copyAddress(ADDRESS));
    expect(notify.success).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalledWith(layoutCopy.copyFailed, { id: "address-copied" });
  });
});
