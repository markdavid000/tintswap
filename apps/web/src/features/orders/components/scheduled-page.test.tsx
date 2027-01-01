import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type * as contracts from "@tintswap/contracts";
import { pad } from "viem";
import type * as viem from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import type { WalletState } from "@/hooks/use-wallet";
import { ordersCopy } from "../copy";
import { ScheduledPage } from "./scheduled-page";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc || btc.price.kind !== "pyth") throw new Error("Tokens are missing.");
const BTC_FEED = btc.price.priceId.toLowerCase();

const { ME, JOB_ADDRESS, state } = vi.hoisted(() => ({
  ME: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const,
  JOB_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const,
  state: {
    job: null as `0x${string}` | null,
    wallet: { status: "disconnected" } as WalletState,
    hidden: { status: "revealed", amount: 0n } as HiddenBalance,
    read: vi.fn(),
    place: vi.fn(),
    runNow: vi.fn(),
    now: 1_800_000_000n,
    blockNumber: vi.fn(),
    events: vi.fn(),
    cancel: vi.fn(),
    permit: "needed",
    grant: vi.fn(),
    decrypted: undefined as Record<string, unknown> | undefined,
  },
}));

vi.mock("@tintswap/contracts", async (original) => {
  const real = await original<typeof contracts>();
  return {
    ...real,
    bscTestnetDeployment: {
      ...real.bscTestnetDeployment,
      get plans() {
        return state.job;
      },
    },
  };
});
vi.mock("wagmi", () => ({
  useConfig: () => ({}),
  useConnection: () => ({ status: "connected", address: ME, chainId: 97 }),
}));
vi.mock("wagmi/actions", () => ({ readContract: state.read }));
vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [],
    connecting: false,
    connect: vi.fn(),
    switchNetwork: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-hidden-balance", () => ({ useHiddenBalance: () => state.hidden }));
vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => ({ status: "none" }) }));
vi.mock("@/hooks/use-public-balances", () => ({ usePublicBalances: () => ({ status: "none" }) }));
vi.mock("@/hooks/use-live-prices", () => ({
  useLivePrices: () => ({
    status: "ready",
    prices: new Map([[BTC_FEED, 9_500_000_000_000n]]),
  }),
}));
vi.mock("@/hooks/use-reveal-permit", () => ({
  useRevealPermit: () => ({
    status: state.permit,
    grant: state.grant,
    granting: false,
    retry: vi.fn(),
  }),
}));
vi.mock("@zama-fhe/react-sdk", () => ({
  useDecryptValues: () => ({ data: state.decrypted, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/hooks/use-now", () => ({ useNow: () => state.now }));
vi.mock("viem", async (original) => ({
  ...(await original<typeof viem>()),
  createPublicClient: () => ({
    getBlockNumber: state.blockNumber,
    getContractEvents: state.events,
  }),
}));
vi.mock("../hooks/use-create-plan", () => ({
  useCreatePlan: () => ({ start: state.place, working: false, label: "" }),
}));
vi.mock("../hooks/use-plan-actions", () => ({
  usePlanActions: () => ({
    runNow: { start: state.runNow, working: false, label: "" },
    cancel: { start: state.cancel, working: false, label: "" },
  }),
}));

const PLAN = {
  owner: ME,
  tokenIn: usdt.confidentialAddress,
  tokenOut: btc.confidentialAddress,
  interval: 86_400n,
  nextRunAt: 1_799_990_000n,
  endsAt: 1_800_000_000n + 3n * 86_400n,
  active: true,
  amountPerRun: pad("0x04"),
  budgetLeft: pad("0x05"),
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ScheduledPage />
    </QueryClientProvider>
  );
}

function listWith(plans: unknown[]) {
  state.read.mockImplementation(async (_config, call: { functionName: string }) =>
    call.functionName === "activePlans" ? plans.map((_, index) => BigInt(index + 1)) : plans[0]
  );
}

describe("ScheduledPage", () => {
  beforeEach(() => {
    state.job = JOB_ADDRESS;
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 1_000_000_000n };
    state.permit = "needed";
    state.decrypted = undefined;
    state.now = 1_800_000_000n;
    state.place.mockClear();
    state.runNow.mockClear();
    state.blockNumber.mockResolvedValue(100_000n);
    state.events.mockResolvedValue([]);
    listWith([]);
  });

  it("shows coming soon instead of the form before the book is set up", () => {
    state.job = null;
    renderPage();
    expect(screen.getByText(ordersCopy.comingSoon.title)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ordersCopy.plan.create })).toBeNull();
    expect(screen.getByRole("link", { name: sharedCopy.tradeTabs.scheduled })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  it("starts hidden scheduled buys split across the runs", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(ordersCopy.plan.totalLabel)), {
      target: { value: "100" },
    });
    expect(screen.getByText(ordersCopy.plan.perRun("25", "USDT"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: ordersCopy.plan.intervals.weekly }));
    fireEvent.change(screen.getByLabelText(ordersCopy.plan.runsLabel), { target: { value: "2" } });
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    fireEvent.click(screen.getByRole("button", { name: ordersCopy.plan.create }));
    expect(state.place).toHaveBeenCalledWith({
      sell: usdt,
      buy: btc,
      budget: 100_000_000n,
      amountPerRun: 50_000_000n,
      interval: 604_800n,
      endsAt: 1_800_000_000n + 604_800n + 302_400n,
    });
    vi.restoreAllMocks();
  });

  it("asks for a valid number of buys", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(ordersCopy.plan.totalLabel)), {
      target: { value: "100" },
    });
    fireEvent.change(screen.getByLabelText(ordersCopy.plan.runsLabel), { target: { value: "0" } });
    expect(screen.getByRole("button", { name: ordersCopy.button.enterRuns })).toBeDisabled();
  });

  it("shows an empty list", async () => {
    renderPage();
    expect(await screen.findByText(ordersCopy.plan.empty)).toBeInTheDocument();
  });

  it("offers a retry when the plans can't load", async () => {
    state.read.mockRejectedValue(new Error("down"));
    renderPage();
    expect(await screen.findByText(ordersCopy.listFailed)).toBeInTheDocument();
  });

  it("shows a due plan with runs left, hidden amounts and run now", async () => {
    listWith([PLAN]);
    renderPage();
    const row = (await screen.findByText(ordersCopy.plan.pair("USDT", "BTC"))).closest("li");
    if (!row) throw new Error("no row");
    expect(within(row).getByText(ordersCopy.plan.runsLeft(4))).toBeInTheDocument();
    expect(within(row).getAllByText(sharedCopy.hiddenAmount)).toHaveLength(2);
    expect(within(row).getByText(ordersCopy.plan.noRuns)).toBeInTheDocument();
    fireEvent.click(within(row).getByRole("button", { name: ordersCopy.plan.runNow }));
    expect(state.runNow).toHaveBeenCalled();
    await act(async () =>
      fireEvent.click(within(row).getByRole("button", { name: ordersCopy.plan.stop }))
    );
    expect(state.cancel).toHaveBeenCalled();
  });

  it("reveals what is left and what each buy got", async () => {
    state.permit = "granted";
    state.events.mockImplementation(async (filter: { fromBlock: bigint }) =>
      filter.fromBlock === 90_001n
        ? [{ args: { planId: 1n, bought: pad("0x0a") }, transactionHash: pad("0xa1") }]
        : []
    );
    state.decrypted = {
      [pad("0x05")]: 75_000_000n,
      [pad("0x04")]: 25_000_000n,
      [pad("0x0a")]: 263n,
    };
    listWith([{ ...PLAN, nextRunAt: 1_800_050_000n }]);
    renderPage();
    expect(await screen.findByText("75 USDT")).toBeInTheDocument();
    expect(screen.getByText("25 USDT")).toBeInTheDocument();
    expect(await screen.findByText("0.000263 BTC")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ordersCopy.plan.runNow })).toBeNull();
  });
});
