import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useSideMenu } from "./use-side-menu";

const state = vi.hoisted(() => ({ pathname: "/swap" }));

vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));

describe("useSideMenu", () => {
  it("opens and closes", () => {
    state.pathname = "/swap";
    const { result } = renderHook(() => useSideMenu());
    expect(result.current.open).toBe(false);
    act(() => result.current.setOpen(true));
    expect(result.current.open).toBe(true);
    act(() => result.current.close());
    expect(result.current.open).toBe(false);
  });

  it("closes when the page changes", () => {
    state.pathname = "/swap";
    const { result, rerender } = renderHook(() => useSideMenu());
    act(() => result.current.setOpen(true));
    state.pathname = "/shield";
    rerender();
    expect(result.current.open).toBe(false);
    expect(result.current.pathname).toBe("/shield");
  });
});
