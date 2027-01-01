import { act, renderHook } from "@testing-library/react";
import type * as contracts from "@tintswap/contracts";
import { pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { usePlaceOrder } from "./use-place-order";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Order tokens are missing.");

const { ACCOUNT, ORDERS_ADDRESS, state } = vi.hoisted(() => ({
  ACCOUNT: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const,
  ORDERS_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const,
  state: {
    orders: null as `0x${string}` | null,
    chainId: 97,
    encrypt: vi.fn(),
    simulate: vi.fn(),
    write: vi.fn(),
    wait: vi.fn(),
    fees: vi.fn(),
    read: vi.fn(),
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
      get limitOrders() {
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
  readContract: state.read,
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: state.invalidate }),
}));
vi.mock("@/hooks/use-zama", () => ({ useEncrypt: () => ({ mutateAsync: state.encrypt }) }));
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

const HANDLES = [pad("0x0a"), pad("0x0b"), pad("0x0c"), pad("0x0d")];
const UNIT = 10n ** 12n;
const BUY_BTC = {
  sell: usdt,
  buy: btc,
  amount: 250_000_000n,
  rate: UNIT / 90_000n,
  expiresAt: 1_800_086_400n,
};
const SELL_BTC = {
  sell: btc,
  buy: usdt,
  amount: 50_000_000n,
  rate: 95_000n * UNIT,
  expiresAt: 1_800_086_400n,
};
const PLAN = BUY_BTC;
const [LOW, HIGH] =
  BigInt(usdt.confidentialAddress) < BigInt(btc.confidentialAddress) ? [usdt, btc] : [btc, usdt];

describe("usePlaceOrder", () => {
  beforeEach(() => {
    state.orders = ORDERS_ADDRESS;
    state.chainId = 97;
    state.encrypt.mockReset().mockResolvedValue({ encryptedValues: HANDLES, inputProof: "0x2222" });
    state.read.mockReset().mockResolvedValue(true);
    state.simulate.mockReset().mockResolvedValue({});
    state.write.mockReset().mockResolvedValue("0xfeed");
    state.wait.mockReset().mockResolvedValue({ status: "success", logs: [] });
    state.fees.mockReset().mockResolvedValue({ maxFeePerGas: 5n, maxPriorityFeePerGas: 1n });
    state.record.mockClear();
    state.refresh.mockClear();
    state.invalidate.mockClear();
    state.error.mockClear();
  });

  it("hides the real amount on the sold side, zero on the other, the side and the price", async () => {
    const { result } = renderHook(() => usePlaceOrder());
    await act(async () => result.current.start(SELL_BTC));
    const sellsA = LOW.key === "BTC";
    const limit = sellsA ? SELL_BTC.rate : (UNIT * UNIT) / SELL_BTC.rate;
    expect(state.encrypt).toHaveBeenCalledWith({
      values: [
        { type: "euint64", value: sellsA ? 50_000_000n : 0n },
        { type: "euint64", value: sellsA ? 0n : 50_000_000n },
        { type: "ebool", value: sellsA },
        { type: "euint64", value: limit },
      ],
      contractAddress: ORDERS_ADDRESS,
      userAddress: ACCOUNT,
    });
  });

  it("sends the two tokens in fixed order to the orders book in one call", async () => {
    const { result } = renderHook(() => usePlaceOrder());
    await act(async () => result.current.start(BUY_BTC));
    const call = state.write.mock.calls[0]?.[1];
    expect(call).toMatchObject({
      address: ORDERS_ADDRESS,
      functionName: "create",
      account: ACCOUNT,
      maxFeePerGas: 5n,
    });
    expect(call.args[0]).toEqual({
      tokenA: LOW.confidentialAddress,
      tokenB: HIGH.confidentialAddress,
      expiresAt: 1_800_086_400n,
      amountA: HANDLES[0],
      amountB: HANDLES[1],
      sellsA: HANDLES[2],
      limitPrice: HANDLES[3],
      proof: "0x2222",
    });
    expect(state.write).toHaveBeenCalledTimes(1);
  });

  it("first lets the orders book move each token that is not allowed yet", async () => {
    state.read.mockImplementation(
      async (_config, call: { address: string }) => call.address === btc.confidentialAddress
    );
    const { result } = renderHook(() => usePlaceOrder());
    await act(async () => result.current.start(BUY_BTC));
    expect(state.write).toHaveBeenCalledTimes(2);
    expect(state.write.mock.calls[0]?.[1]).toMatchObject({
      address: usdt.confidentialAddress,
      functionName: "setOperator",
    });
    expect(state.write.mock.calls[0]?.[1].args[0]).toBe(ORDERS_ADDRESS);
    expect(state.write.mock.calls[1]?.[1]).toMatchObject({ functionName: "create" });
  });

  it("refreshes the balance, reloads the orders and records the activity once it lands", async () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => usePlaceOrder(onDone));
    await act(async () => result.current.start(PLAN));
    expect(state.refresh).toHaveBeenCalledWith([usdt, btc]);
    expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["orders", "limit"] });
    expect(state.record).toHaveBeenCalledWith(
      ACCOUNT,
      expect.objectContaining({
        kind: "limit",
        step: "placed",
        hash: "0xfeed",
        tokens: [usdt, btc],
      })
    );
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith("0xfeed"));
  });

  it("reports working while it runs", async () => {
    let finish: (value: unknown) => void = () => undefined;
    state.wait.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderHook(() => usePlaceOrder());
    act(() => result.current.start(PLAN));
    await vi.waitFor(() => expect(result.current.status.kind).toBe("sending"));
    expect(result.current.working).toBe(true);
    await act(async () => finish({ status: "success", logs: [] }));
  });

  it("records nothing and shows an error when the order fails", async () => {
    state.wait.mockResolvedValue({ status: "reverted", logs: [] });
    const { result } = renderHook(() => usePlaceOrder());
    await act(async () => result.current.start(PLAN));
    await vi.waitFor(() => expect(result.current.status.kind).toBe("failed"));
    expect(state.record).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalled();
  });

  it("does nothing before limit orders are set up on the network", async () => {
    state.orders = null;
    const { result } = renderHook(() => usePlaceOrder());
    await act(async () => result.current.start(PLAN));
    expect(state.encrypt).not.toHaveBeenCalled();
    expect(state.write).not.toHaveBeenCalled();
  });

  it("does nothing on the wrong network", async () => {
    state.chainId = 1;
    const { result } = renderHook(() => usePlaceOrder());
    await act(async () => result.current.start(PLAN));
    expect(state.write).not.toHaveBeenCalled();
  });
});
