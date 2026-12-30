import { act, renderHook } from "@testing-library/react";
import { DelegationNotFoundError, WILDCARD_CONTRACT } from "@zama-fhe/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorCopy } from "@/lib/copy";
import { useAccessRow } from "./use-access-row";

const OWNER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
const ACCOUNTANT = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const;

const state = vi.hoisted(() => ({
  status: {
    data: undefined as undefined | { isActive: boolean; expiryTimestamp: bigint },
    isError: false,
    refetch: vi.fn(),
  },
  config: null as unknown,
  revoke: vi.fn(),
  revokeContract: null as string | null,
  error: vi.fn(),
}));

vi.mock("@zama-fhe/react-sdk", () => ({
  useDelegationStatus: (config: unknown) => {
    state.config = config;
    return state.status;
  },
  useRevokeDelegation: (contract: string) => {
    state.revokeContract = contract;
    return { mutateAsync: state.revoke };
  },
}));
vi.mock("@/lib/notify", () => ({
  notify: {
    loading: vi.fn(),
    success: vi.fn(),
    error: state.error,
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));

describe("useAccessRow", () => {
  beforeEach(() => {
    state.status = { data: undefined, isError: false, refetch: vi.fn() };
    state.revoke.mockReset().mockResolvedValue({ txHash: "0x01", receipt: {} });
    state.error.mockClear();
  });

  it("checks the access for every token between the two wallets", () => {
    const { result } = renderHook(() => useAccessRow(OWNER, ACCOUNTANT, vi.fn()));
    expect(result.current.state).toEqual({ status: "loading" });
    expect(state.config).toEqual({
      contractAddress: WILDCARD_CONTRACT,
      delegatorAddress: OWNER,
      delegateAddress: ACCOUNTANT,
    });
  });

  it("reads active, ended, missing and failed access", () => {
    const { result, rerender } = renderHook(() => useAccessRow(OWNER, ACCOUNTANT, vi.fn()));
    state.status = {
      data: { isActive: true, expiryTimestamp: 1_900_000_000n },
      isError: false,
      refetch: vi.fn(),
    };
    rerender();
    expect(result.current.state).toEqual({
      status: "active",
      end: { kind: "at", date: new Date(1_900_000_000_000) },
    });
    state.status = {
      data: { isActive: false, expiryTimestamp: 1_700_000_000n },
      isError: false,
      refetch: vi.fn(),
    };
    rerender();
    expect(result.current.state).toEqual({ status: "ended", on: new Date(1_700_000_000_000) });
    state.status = {
      data: { isActive: false, expiryTimestamp: 0n },
      isError: false,
      refetch: vi.fn(),
    };
    rerender();
    expect(result.current.state).toEqual({ status: "none" });
    const refetch = vi.fn();
    state.status = { data: undefined, isError: true, refetch };
    rerender();
    const current = result.current.state;
    expect(current.status).toBe("failed");
    if (current.status === "failed") current.retry();
    expect(refetch).toHaveBeenCalled();
  });

  it("removes access and then drops the wallet from the list", async () => {
    const onRemoved = vi.fn();
    const { result } = renderHook(() => useAccessRow(OWNER, ACCOUNTANT, onRemoved));
    await act(async () => result.current.revoke());
    expect(state.revokeContract).toBe(WILDCARD_CONTRACT);
    expect(state.revoke).toHaveBeenCalledWith({ delegateAddress: ACCOUNTANT });
    expect(onRemoved).toHaveBeenCalled();
  });

  it("says plainly when there is nothing to remove", async () => {
    const onRemoved = vi.fn();
    state.revoke.mockRejectedValue(new DelegationNotFoundError("missing"));
    const { result } = renderHook(() => useAccessRow(OWNER, ACCOUNTANT, onRemoved));
    await act(async () => result.current.revoke());
    expect(onRemoved).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalledWith(errorCopy.sharingRefusals.DELEGATION_NOT_FOUND, {
      id: `share-revoke-${ACCOUNTANT}`,
    });
  });
});
