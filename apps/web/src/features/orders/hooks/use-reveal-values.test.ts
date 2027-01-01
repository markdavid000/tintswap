import { renderHook } from "@testing-library/react";
import { pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useRevealValues } from "./use-reveal-values";

const { JOB_ADDRESS, state } = vi.hoisted(() => ({
  JOB_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const,
  state: {
    permit: { status: "granted" } as { status: string },
    permitFor: vi.fn(),
    decryptInputs: vi.fn(),
    decrypted: { data: undefined, isError: false } as {
      data: Record<string, unknown> | undefined;
      isError: boolean;
    },
    grant: vi.fn(),
    retry: vi.fn(),
    refetch: vi.fn(),
  },
}));

vi.mock("@/hooks/use-reveal-permit", () => ({
  useRevealPermit: (extra: readonly string[]) => {
    state.permitFor(extra);
    return { ...state.permit, grant: state.grant, granting: false, retry: state.retry };
  },
}));
vi.mock("@zama-fhe/react-sdk", () => ({
  useDecryptValues: (inputs: unknown, options: unknown) => {
    state.decryptInputs(inputs, options);
    return { ...state.decrypted, refetch: state.refetch };
  },
}));

const AMOUNT = pad("0x01");
const FILLED = pad("0x02");
const VALUES = [
  { handle: AMOUNT, contract: JOB_ADDRESS },
  { handle: FILLED, contract: JOB_ADDRESS },
];

describe("useRevealValues", () => {
  beforeEach(() => {
    state.permit = { status: "granted" };
    state.decrypted = { data: undefined, isError: false };
    state.permitFor.mockClear();
    state.decryptInputs.mockClear();
  });

  it("asks the reveal permit to cover the book and reads each value from it", () => {
    state.decrypted = { data: { [AMOUNT]: 42n, [FILLED]: true }, isError: false };
    const { result } = renderHook(() => useRevealValues(JOB_ADDRESS, VALUES));
    expect(state.permitFor).toHaveBeenCalledWith([JOB_ADDRESS]);
    expect(state.decryptInputs).toHaveBeenCalledWith(
      [
        { encryptedValue: AMOUNT, contractAddress: JOB_ADDRESS },
        { encryptedValue: FILLED, contractAddress: JOB_ADDRESS },
      ],
      { enabled: true }
    );
    if (result.current.status !== "revealed") throw new Error("not revealed");
    expect(result.current.read(AMOUNT)).toBe(42n);
    expect(result.current.read(FILLED)).toBe(true);
    expect(result.current.read(pad("0x09"))).toBeNull();
  });

  it("stays hidden until the owner reveals", () => {
    state.permit = { status: "needed" };
    const { result } = renderHook(() => useRevealValues(JOB_ADDRESS, VALUES));
    expect(result.current).toMatchObject({ status: "sealed", revealing: false });
    expect(state.decryptInputs).toHaveBeenCalledWith(expect.anything(), { enabled: false });
  });

  it("loads while the values come back", () => {
    expect(renderHook(() => useRevealValues(JOB_ADDRESS, VALUES)).result.current.status).toBe(
      "loading"
    );
  });

  it("offers a retry when revealing fails", () => {
    state.decrypted = { data: undefined, isError: true };
    const { result } = renderHook(() => useRevealValues(JOB_ADDRESS, VALUES));
    if (result.current.status !== "failed") throw new Error("not failed");
    result.current.retry();
    expect(state.refetch).toHaveBeenCalled();
  });

  it("has nothing to show without a wallet", () => {
    state.permit = { status: "unavailable" };
    expect(renderHook(() => useRevealValues(JOB_ADDRESS, VALUES)).result.current.status).toBe(
      "none"
    );
  });
});
