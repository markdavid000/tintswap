import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { Activity } from "@/lib/activity";
import { activityCopy } from "../copy";
import { useStatement } from "./use-statement";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
const SWAP: Activity = {
  kind: "swap",
  hash: `0x${"1".repeat(64)}`,
  time: 1_800_000_000,
  tokens: [usdt, btc],
};

const state = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  blobs: [] as Blob[],
  names: [] as string[],
}));

vi.mock("@/lib/notify", () => ({
  notify: {
    loading: vi.fn(),
    success: state.success,
    error: state.error,
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));

const NONE: HiddenBalances = { status: "none" };

function setup(props: Partial<Parameters<typeof useStatement>[0]> = {}) {
  return renderHook(() =>
    useStatement({ address: ME, entries: [SWAP], ready: true, hidden: NONE, ...props })
  );
}

describe("useStatement", () => {
  beforeEach(() => {
    state.success.mockClear();
    state.error.mockClear();
    state.blobs = [];
    state.names = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: vi.fn((blob: Blob) => {
          state.blobs.push(blob);
          return "blob:statement";
        }),
        revokeObjectURL: vi.fn(),
      })
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      state.names.push(this.download);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("saves a statement file named after the wallet and confirms it", async () => {
    const { result } = setup();
    expect(result.current.disabled).toBe(false);
    await act(async () => result.current.start());
    await vi.waitFor(() => expect(state.success).toHaveBeenCalled());
    expect(state.success.mock.calls[0]?.[0]).toBe(activityCopy.statement.done);
    expect(state.names).toHaveLength(1);
    expect(state.names[0]).toMatch(/^tintswap-statement-0x300fac77-\d{4}-\d{2}-\d{2}\.csv$/);
    const text = await state.blobs[0]?.text();
    expect(text).toContain(activityCopy.statement.kinds.swap);
    expect(text).not.toContain(activityCopy.statement.kinds.balance);
  });

  it("adds revealed hidden balances, leaving out empty ones", async () => {
    const hidden: HiddenBalances = {
      status: "revealed",
      amounts: new Map([
        ["USDT", 2_500_000n],
        ["BTC", 0n],
      ]),
    };
    const { result } = setup({ hidden });
    await act(async () => result.current.start());
    await vi.waitFor(() => expect(state.blobs).toHaveLength(1));
    const text = (await state.blobs[0]?.text()) ?? "";
    expect(text).toContain(`${activityCopy.statement.kinds.balance},USDT,2.5`);
    expect(text).not.toContain(`${activityCopy.statement.kinds.balance},BTC`);
  });

  it("stays off while activity or balances load, and when there is nothing to save", () => {
    expect(setup({ ready: false }).result.current.disabled).toBe(true);
    expect(setup({ hidden: { status: "loading" } }).result.current.disabled).toBe(true);
    expect(setup({ entries: [] }).result.current.disabled).toBe(true);
    expect(setup({ address: null }).result.current.disabled).toBe(true);
  });

  it("can save balances alone when the list is empty", () => {
    const hidden: HiddenBalances = { status: "revealed", amounts: new Map([["USDT", 1n]]) };
    expect(setup({ entries: [], hidden }).result.current.disabled).toBe(false);
  });

  it("reports a failure when the file cannot be made", async () => {
    vi.mocked(URL.createObjectURL).mockImplementation(() => {
      throw new Error("no space");
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { result } = setup();
    await act(async () => result.current.start());
    await vi.waitFor(() => expect(state.error).toHaveBeenCalled());
    expect(state.success).not.toHaveBeenCalled();
  });
});
