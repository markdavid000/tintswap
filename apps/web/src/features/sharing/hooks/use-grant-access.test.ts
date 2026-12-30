import { act, renderHook } from "@testing-library/react";
import {
  DelegationCooldownError,
  DelegationSelfNotAllowedError,
  WILDCARD_CONTRACT,
} from "@zama-fhe/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorCopy } from "@/lib/copy";
import { sharingCopy } from "../copy";
import { useGrantAccess } from "./use-grant-access";

const ACCOUNTANT = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const;
const DAY = 86_400_000;

const state = vi.hoisted(() => ({
  contract: null as string | null,
  delegate: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@zama-fhe/react-sdk", () => ({
  useDelegateDecryption: (contract: string) => {
    state.contract = contract;
    return { mutateAsync: state.delegate };
  },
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

describe("useGrantAccess", () => {
  beforeEach(() => {
    state.delegate.mockReset().mockResolvedValue({ txHash: "0x01", receipt: {} });
    state.success.mockClear();
    state.error.mockClear();
  });

  it.each([
    ["day", DAY],
    ["month", 30 * DAY],
    ["year", 365 * DAY],
  ] as const)("shares every hidden token for %s", async (duration, length) => {
    const onShared = vi.fn();
    const { result } = renderHook(() => useGrantAccess(onShared));
    const before = Date.now();
    await act(async () => result.current.start({ delegate: ACCOUNTANT, duration }));
    expect(state.contract).toBe(WILDCARD_CONTRACT);
    const call = state.delegate.mock.calls[0]?.[0] as {
      delegateAddress: string;
      expirationDate: Date;
    };
    expect(call.delegateAddress).toBe(ACCOUNTANT);
    expect(call.expirationDate.getTime()).toBeGreaterThanOrEqual(before + length);
    expect(call.expirationDate.getTime()).toBeLessThanOrEqual(Date.now() + length);
    expect(onShared).toHaveBeenCalledWith(ACCOUNTANT);
    expect(state.success).toHaveBeenCalledWith(
      expect.stringContaining(sharingCopy.give.shared("").trim()),
      { id: "share-grant" }
    );
  });

  it("explains a refusal in plain words and records nothing", async () => {
    const onShared = vi.fn();
    state.delegate.mockRejectedValue(new DelegationCooldownError("cooldown"));
    const { result } = renderHook(() => useGrantAccess(onShared));
    await act(async () => result.current.start({ delegate: ACCOUNTANT, duration: "day" }));
    expect(onShared).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalledWith(errorCopy.sharingRefusals.DELEGATION_COOLDOWN, {
      id: "share-grant",
    });
    state.delegate.mockRejectedValue(new DelegationSelfNotAllowedError("self"));
    await act(async () => result.current.start({ delegate: ACCOUNTANT, duration: "day" }));
    expect(state.error).toHaveBeenLastCalledWith(
      errorCopy.sharingRefusals.DELEGATION_SELF_NOT_ALLOWED,
      { id: "share-grant" }
    );
  });
});
