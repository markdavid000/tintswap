import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { developersCopy } from "../copy";
import { useCopy } from "./use-copy";

const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/lib/notify", () => ({ notify }));

const ADDRESS = "0x00000000000000000000000000000000000000a1";

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("useCopy", () => {
  beforeEach(() => {
    notify.success.mockClear();
    notify.error.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("copies, confirms and marks the item as copied for a moment", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard(writeText);
    const { result } = renderHook(() => useCopy());
    await act(async () => result.current.copy("pool", ADDRESS, developersCopy.copied));
    expect(writeText).toHaveBeenCalledWith(ADDRESS);
    expect(notify.success).toHaveBeenCalledWith(developersCopy.copied, { id: "developers-copy" });
    expect(result.current.copied).toBe("pool");
    act(() => vi.advanceTimersByTime(1_500));
    expect(result.current.copied).toBeNull();
  });

  it("says so when the browser refuses to copy", async () => {
    stubClipboard(() =>
      Promise.reject(new DOMException("Document is not focused.", "NotAllowedError"))
    );
    const { result } = renderHook(() => useCopy());
    await act(async () => result.current.copy("pool", ADDRESS, developersCopy.copied));
    expect(notify.success).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalledWith(developersCopy.copyFailed, {
      id: "developers-copy",
    });
    expect(result.current.copied).toBeNull();
  });
});
