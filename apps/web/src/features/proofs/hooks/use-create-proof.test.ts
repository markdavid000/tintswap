import { act, renderHook } from "@testing-library/react";
import { tintProofsAbi } from "@tintswap/contracts";
import type * as Contracts from "@tintswap/contracts";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { encodeAbiParameters, encodeEventTopics, pad, zeroHash } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useCreateProof } from "./use-create-proof";

const usdt = findToken("USDT");
if (!usdt) throw new Error("USDT is missing.");

const PROOFS = "0x2222222222222222222222222222222222222222" as const;
const BALANCE = pad("0xba1a");

const { ACCOUNT, state } = vi.hoisted(() => {
  const ACCOUNT = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
  return {
    ACCOUNT,
    state: {
      proofs: null as string | null,
      connection: { status: "connected", address: ACCOUNT, chainId: 97 } as {
        status: string;
        address?: string;
        chainId?: number;
      },
      read: vi.fn(),
      simulate: vi.fn(),
      write: vi.fn(),
      wait: vi.fn(),
      fees: vi.fn(),
      fetch: vi.fn(),
      recordActivity: vi.fn(() => Promise.resolve()),
    },
  };
});

vi.mock("@tintswap/contracts", async (original) => {
  const real = await original<typeof Contracts>();
  return {
    ...real,
    bscTestnetDeployment: {
      ...real.bscTestnetDeployment,
      get proofs() {
        return state.proofs;
      },
    },
  };
});
vi.mock("wagmi", () => ({ useConfig: () => ({}), useConnection: () => state.connection }));
vi.mock("wagmi/actions", () => ({
  readContract: state.read,
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: state.fees,
}));
vi.mock("@/hooks/use-recent-activity", () => ({ useRecordActivity: () => state.recordActivity }));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

function requestedLog(proofId: bigint) {
  return {
    address: PROOFS,
    topics: encodeEventTopics({
      abi: tintProofsAbi,
      eventName: "ProofRequested",
      args: { proofId, holder: ACCOUNT, token: usdt?.confidentialAddress },
    }),
    data: encodeAbiParameters([{ type: "uint64" }, { type: "bytes32" }], [5n, pad("0xab")]),
  };
}

function readsWith({ allowed, balance = BALANCE }: { allowed: boolean; balance?: string }) {
  return async (_config: unknown, request: { functionName: string }) =>
    request.functionName === "isAllowed" ? allowed : balance;
}

const PLAN = { token: usdt, threshold: 1_000_000_000n };

describe("useCreateProof", () => {
  beforeEach(() => {
    state.proofs = PROOFS;
    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    state.read.mockReset().mockImplementation(readsWith({ allowed: false }));
    state.simulate.mockReset().mockResolvedValue({});
    state.write.mockReset().mockResolvedValueOnce("0xa1").mockResolvedValueOnce("0xb2");
    state.wait
      .mockReset()
      .mockResolvedValueOnce({ status: "success", logs: [] })
      .mockResolvedValueOnce({ status: "success", logs: [requestedLog(7n)] });
    state.fees.mockReset().mockResolvedValue({ maxFeePerGas: 3n, maxPriorityFeePerGas: 1n });
    state.recordActivity.mockClear();
    state.fetch.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", state.fetch);
  });

  it("lets the check read the balance, asks the question and asks for it to be checked", async () => {
    const onCreated = vi.fn();
    const { result } = renderHook(() => useCreateProof(onCreated));
    await act(async () => result.current.start(PLAN));
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith({ proofId: 7n }));
    expect(state.write).toHaveBeenNthCalledWith(
      1,
      {},
      expect.objectContaining({
        address: bscTestnet.aclContractAddress,
        functionName: "allow",
        args: [BALANCE, PROOFS],
        maxFeePerGas: 3n,
      })
    );
    expect(state.write).toHaveBeenNthCalledWith(
      2,
      {},
      expect.objectContaining({
        address: PROOFS,
        functionName: "prove",
        args: [usdt.confidentialAddress, 1_000_000_000n],
      })
    );
    expect(state.recordActivity).toHaveBeenCalledWith(ACCOUNT, {
      kind: "proof",
      hash: "0xb2",
      time: 1_800_000_000,
      tokens: [usdt],
      threshold: 1_000_000_000n,
      proofId: 7n,
    });
    expect(state.fetch).toHaveBeenCalledWith(
      "/api/proofs",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ proofId: "7" }) })
    );
    expect(result.current.status.kind).toBe("done");
  });

  it("skips the first confirmation when the check can already read the balance", async () => {
    state.read.mockImplementation(readsWith({ allowed: true }));
    state.write.mockReset().mockResolvedValue("0xb2");
    state.wait.mockReset().mockResolvedValue({ status: "success", logs: [requestedLog(3n)] });
    const onCreated = vi.fn();
    const { result } = renderHook(() => useCreateProof(onCreated));
    await act(async () => result.current.start(PLAN));
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith({ proofId: 3n }));
    expect(state.write).toHaveBeenCalledTimes(1);
  });

  it("still finishes when asking for the check fails, and logs it", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    state.fetch.mockResolvedValue(new Response("{}", { status: 503 }));
    const onCreated = vi.fn();
    const { result } = renderHook(() => useCreateProof(onCreated));
    await act(async () => result.current.start(PLAN));
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalled());
    await vi.waitFor(() => expect(logged).toHaveBeenCalled());
    logged.mockRestore();
  });

  it("fails without a wallet, without a balance, or before proofs are set up", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onCreated = vi.fn();
    state.connection = { status: "disconnected" };
    const first = renderHook(() => useCreateProof(onCreated));
    await act(async () => first.result.current.start(PLAN));
    await vi.waitFor(() => expect(first.result.current.status.kind).toBe("failed"));

    state.connection = { status: "connected", address: ACCOUNT, chainId: 97 };
    state.read.mockImplementation(readsWith({ allowed: false, balance: zeroHash }));
    const second = renderHook(() => useCreateProof(onCreated));
    await act(async () => second.result.current.start(PLAN));
    await vi.waitFor(() => expect(second.result.current.status.kind).toBe("failed"));

    state.proofs = null;
    const third = renderHook(() => useCreateProof(onCreated));
    await act(async () => third.result.current.start(PLAN));
    await vi.waitFor(() => expect(third.result.current.status.kind).toBe("failed"));

    expect(state.write).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it("fails when a step does not go through", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    state.wait.mockReset().mockResolvedValue({ status: "reverted", logs: [] });
    const onCreated = vi.fn();
    const { result } = renderHook(() => useCreateProof(onCreated));
    await act(async () => result.current.start(PLAN));
    await vi.waitFor(() => expect(result.current.status.kind).toBe("failed"));
    expect(state.write).toHaveBeenCalledTimes(1);
    expect(onCreated).not.toHaveBeenCalled();
    logged.mockRestore();
  });
});
