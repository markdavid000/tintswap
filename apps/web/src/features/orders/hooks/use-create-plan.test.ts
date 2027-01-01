import { act, renderHook } from "@testing-library/react";
import type * as contracts from "@tintswap/contracts";
import { decodeAbiParameters, getAddress, pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useCreatePlan } from "./use-create-plan";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Order tokens are missing.");

const { ACCOUNT, PLANS_ADDRESS, state } = vi.hoisted(() => ({
  ACCOUNT: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const,
  PLANS_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const,
  state: {
    orders: null as `0x${string}` | null,
    chainId: 97,
    encrypt: vi.fn(),
    simulate: vi.fn(),
    write: vi.fn(),
    wait: vi.fn(),
    fees: vi.fn(),
    invalidate: vi.fn(async () => undefined),
    refresh: vi.fn(async () => undefined),
    record: vi.fn(async () => undefined),
    error: vi.fn(),
  },
}));

vi.mock("@tintswap/contracts", async (original) => {
  const real = await original<typeof contracts>();
  return {
    ...real,
    bscTestnetDeployment: {
      ...real.bscTestnetDeployment,
      get plans() {
        return state.orders;
      },
    },
  };
});
vi.mock("wagmi", () => ({
  useConfig: () => ({}),
  useConnection: () => ({ status: "connected", address: ACCOUNT, chainId: state.chainId }),
}));
vi.mock("wagmi/actions", () => ({
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: state.fees,
  readContract: vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: state.invalidate }),
}));
vi.mock("@zama-fhe/react-sdk", () => ({ useEncrypt: () => ({ mutateAsync: state.encrypt }) }));
vi.mock("@/hooks/use-refresh-hidden-balances", () => ({
  useRefreshHiddenBalances: () => state.refresh,
}));
vi.mock("@/hooks/use-recent-activity", () => ({ useRecordActivity: () => state.record }));
vi.mock("@/lib/notify", () => ({
  notify: {
    loading: vi.fn(),
    success: vi.fn(),
    error: state.error,
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));

const AMOUNT_HANDLE = pad("0x0a");
const LIMIT_HANDLE = pad("0x0b");
const PLAN = {
  sell: usdt,
  buy: btc,
  budget: 250_000_000n,
  amountPerRun: 62_500_000n,
  interval: 86_400n,
  endsAt: 1_800_302_400n,
};

const TERMS = [
  {
    type: "tuple",
    components: [
      { name: "tokenOut", type: "address" },
      { name: "interval", type: "uint64" },
      { name: "endsAt", type: "uint64" },
      { name: "amountPerRun", type: "bytes32" },
      { name: "proof", type: "bytes" },
    ],
  },
] as const;

describe("useCreatePlan", () => {
  beforeEach(() => {
    state.orders = PLANS_ADDRESS;
    state.chainId = 97;
    state.encrypt
      .mockReset()
      .mockImplementation(async (input: { contractAddress: string }) =>
        input.contractAddress === PLANS_ADDRESS
          ? { encryptedValues: [LIMIT_HANDLE], inputProof: "0x2222" }
          : { encryptedValues: [AMOUNT_HANDLE], inputProof: "0x1111" }
      );
    state.simulate.mockReset().mockResolvedValue({});
    state.write.mockReset().mockResolvedValue("0xfeed");
    state.wait.mockReset().mockResolvedValue({ status: "success", logs: [] });
    state.fees.mockReset().mockResolvedValue({ maxFeePerGas: 5n, maxPriorityFeePerGas: 1n });
    state.record.mockClear();
    state.refresh.mockClear();
    state.invalidate.mockClear();
    state.error.mockClear();
  });

  it("hides the budget for the token and the amount per buy for the plans book, both for this wallet", async () => {
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    expect(state.encrypt).toHaveBeenCalledWith({
      values: [{ type: "euint64", value: 250_000_000n }],
      contractAddress: usdt.confidentialAddress,
      userAddress: ACCOUNT,
    });
    expect(state.encrypt).toHaveBeenCalledWith({
      values: [{ type: "euint64", value: 62_500_000n }],
      contractAddress: PLANS_ADDRESS,
      userAddress: ACCOUNT,
    });
  });

  it("sends the hidden budget to the plans book with the plan it expects", async () => {
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    const call = state.write.mock.calls[0]?.[1];
    expect(call).toMatchObject({
      address: usdt.confidentialAddress,
      functionName: "confidentialTransferAndCall",
      account: ACCOUNT,
      maxFeePerGas: 5n,
    });
    const [to, amount, proof, data] = call.args;
    expect([to, amount, proof]).toEqual([PLANS_ADDRESS, AMOUNT_HANDLE, "0x1111"]);
    const [terms] = decodeAbiParameters(TERMS, data);
    expect(terms).toEqual({
      tokenOut: getAddress(btc.confidentialAddress),
      interval: 86_400n,
      endsAt: 1_800_302_400n,
      amountPerRun: LIMIT_HANDLE,
      proof: "0x2222",
    });
  });

  it("refreshes the balance, reloads the plans and records the activity once it lands", async () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useCreatePlan(onDone));
    await act(async () => result.current.start(PLAN));
    expect(state.refresh).toHaveBeenCalledWith([usdt]);
    expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["orders", "plans"] });
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({
        kind: "plan",
        step: "created",
        hash: "0xfeed",
        tokens: [usdt, btc],
      })
    );
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith("0xfeed"));
  });

  it("reports working while it runs", async () => {
    let finish: (value: unknown) => void = () => undefined;
    state.wait.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useCreatePlan());
    act(() => result.current.start(PLAN));
    await vi.waitFor(() => expect(result.current.status.kind).toBe("sending"));
    expect(result.current.working).toBe(true);
    await act(async () => finish({ status: "success", logs: [] }));
  });

  it("records nothing and shows an error when setting up fails", async () => {
    state.wait.mockResolvedValue({ status: "reverted", logs: [] });
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    await vi.waitFor(() => expect(result.current.status.kind).toBe("failed"));
    expect(state.record).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalled();
  });

  it("does nothing before scheduled buys are set up on the network", async () => {
    state.orders = null;
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    expect(state.encrypt).not.toHaveBeenCalled();
    expect(state.write).not.toHaveBeenCalled();
  });

  it("does nothing on the wrong network", async () => {
    state.chainId = 1;
    const { result } = renderHook(() => useCreatePlan());
    await act(async () => result.current.start(PLAN));
    expect(state.write).not.toHaveBeenCalled();
  });
});
