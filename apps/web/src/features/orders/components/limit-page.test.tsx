import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type * as contracts from "@tintswap/contracts";
import { pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import type { WalletState } from "@/hooks/use-wallet";
import { ordersCopy } from "../copy";
import { LimitPage } from "./limit-page";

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
    tryNow: vi.fn(),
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
      get limitOrders() {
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
vi.mock("../hooks/use-place-order", () => ({
  usePlaceOrder: () => ({ start: state.place, working: false, label: "" }),
}));
vi.mock("../hooks/use-order-actions", () => ({
  useOrderActions: () => ({
    tryNow: { start: state.tryNow, working: false, label: "" },
    cancel: { start: state.cancel, working: false, label: "" },
  }),
}));

const ORDER = {
  owner: ME,
  side: 1,
  open: true,
  expiresAt: 4_000_000_000n,
  tokenIn: usdt.confidentialAddress,
  tokenOut: btc.confidentialAddress,
  amount: pad("0x01"),
  limitPrice: pad("0x02"),
  filled: pad("0x03"),
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LimitPage />
    </QueryClientProvider>
  );
}

function listWith(orders: unknown[]) {
  state.read.mockImplementation(async (_config, call: { functionName: string }) =>
    call.functionName === "openOrders" ? orders.map((_, index) => BigInt(index + 1)) : orders[0]
  );
}

describe("LimitPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    state.job = JOB_ADDRESS;
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 1_000_000_000n };
    state.permit = "needed";
    state.decrypted = undefined;
    state.place.mockClear();
    state.tryNow.mockClear();
    listWith([]);
  });

  it("shows coming soon instead of the form before the book is set up", () => {
    state.job = null;
    renderPage();
    expect(screen.getByText(ordersCopy.comingSoon.title)).toBeInTheDocument();
    expect(screen.getByText(ordersCopy.comingSoon.body)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ordersCopy.limit.place })).toBeNull();
    expect(screen.getByRole("link", { name: sharedCopy.tradeTabs.limit })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  it("buys at the price picked from the live price, ending in 7 days unless changed", async () => {
    renderPage();
    const copy = ordersCopy.limit;
    expect(screen.getByText(copy.now("95,000", "USDT"))).toBeInTheDocument();
    expect(screen.getByText(copy.tail.buy)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ordersCopy.button.enterAmount })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.amountLead.buy)), {
      target: { value: "250" },
    });
    expect(screen.getByRole("button", { name: ordersCopy.button.enterPrice })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: copy.shift(-5) }));
    expect(screen.getByLabelText(copy.priceInput("BTC", "USDT"))).toHaveValue("90250");
    expect(screen.getByText(copy.expected("0.00277", "BTC"))).toBeInTheDocument();
    expect(screen.getByText(copy.endsIn(copy.expiry["7d"]))).toBeInTheDocument();
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    fireEvent.click(await screen.findByRole("button", { name: copy.place }));
    expect(state.place).toHaveBeenCalledWith({
      sell: usdt,
      buy: btc,
      side: "buy",
      amount: 250_000_000n,
      limitPrice: 9_025_000_000_000n,
      expiresAt: 1_800_000_000n + 7n * 86_400n - 300n,
    });
    vi.restoreAllMocks();
  });

  it("lets the order end sooner from the ends in control", async () => {
    renderPage();
    const copy = ordersCopy.limit;
    fireEvent.click(screen.getByText(copy.endsIn(copy.expiry["7d"])));
    fireEvent.click(await screen.findByRole("radio", { name: copy.expiry["3d"] }));
    expect(screen.getByText(copy.endsIn(copy.expiry["3d"]))).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.amountLead.buy)), {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByLabelText(copy.priceInput("BTC", "USDT")), {
      target: { value: "90000" },
    });
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    fireEvent.click(screen.getByRole("button", { name: copy.place }));
    expect(state.place).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: 1_800_000_000n + 3n * 86_400n })
    );
    vi.restoreAllMocks();
  });

  it("sells the same token when it is worth the price or more", () => {
    state.hidden = { status: "revealed", amount: 10n ** BigInt(btc.decimals) };
    renderPage();
    const copy = ordersCopy.limit;
    fireEvent.click(screen.getByRole("radio", { name: copy.sides.sell }));
    expect(screen.getByText(copy.verb.sell)).toBeInTheDocument();
    expect(screen.getByText(copy.tail.sell)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.amountLead.sell)), {
      target: { value: "0.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.shift(10) }));
    expect(screen.getByLabelText(copy.priceInput("BTC", "USDT"))).toHaveValue("104500");
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    fireEvent.click(screen.getByRole("button", { name: copy.place }));
    expect(state.place).toHaveBeenCalledWith(
      expect.objectContaining({
        sell: btc,
        buy: usdt,
        side: "sell",
        amount: 10n ** BigInt(btc.decimals) / 2n,
        limitPrice: 10_450_000_000_000n,
      })
    );
    vi.restoreAllMocks();
  });

  it("says when the balance is too low", () => {
    state.hidden = { status: "revealed", amount: 1_000_000n };
    renderPage();
    fireEvent.change(
      screen.getByLabelText(ordersCopy.amountLabel(ordersCopy.limit.amountLead.buy)),
      { target: { value: "5" } }
    );
    fireEvent.change(screen.getByLabelText(ordersCopy.limit.priceInput("BTC", "USDT")), {
      target: { value: "90000" },
    });
    expect(
      screen.getByRole("button", { name: ordersCopy.button.notEnough("USDT") })
    ).toBeDisabled();
  });

  it("keeps open orders closed until the button slides them out", async () => {
    renderPage();
    const toggle = screen.getByRole("button", { name: ordersCopy.limit.panelName(0) });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect((await screen.findByText(ordersCopy.limit.empty)).closest("[inert]")).not.toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(ordersCopy.limit.empty).closest("[inert]")).toBeNull();
  });

  it("counts open orders on the button", async () => {
    listWith([ORDER]);
    renderPage();
    const toggle = await screen.findByRole("button", { name: ordersCopy.limit.panelName(1) });
    expect(within(toggle).getByText("1")).toBeInTheDocument();
  });

  it("shows an empty list", async () => {
    renderPage();
    expect(await screen.findByText(ordersCopy.limit.empty)).toBeInTheDocument();
  });

  it("offers a retry when the orders can't load", async () => {
    state.read.mockRejectedValue(new Error("down"));
    renderPage();
    expect(await screen.findByText(ordersCopy.listFailed)).toBeInTheDocument();
  });

  it("keeps an order's amount, price and outcome hidden until revealed", async () => {
    listWith([ORDER]);
    renderPage();
    const row = (await screen.findByText(ordersCopy.limit.sellsFor("USDT", "BTC"))).closest("li");
    if (!row) throw new Error("no row");
    expect(within(row).getAllByText(sharedCopy.hiddenAmount)).toHaveLength(3);
    fireEvent.click(within(row).getByRole("button", { name: ordersCopy.reveal }));
    expect(state.grant).toHaveBeenCalled();
    fireEvent.click(within(row).getByRole("button", { name: ordersCopy.limit.tryNow }));
    expect(state.tryNow).toHaveBeenCalled();
  });

  it("shows the revealed amount, price and whether it filled", async () => {
    state.permit = "granted";
    state.decrypted = { [pad("0x01")]: 0n, [pad("0x02")]: 9_000_000_000_000n, [pad("0x03")]: true };
    listWith([ORDER]);
    renderPage();
    expect(await screen.findByText(ordersCopy.limit.filled)).toBeInTheDocument();
    expect(screen.getByText("90,000 USDT")).toBeInTheDocument();
    expect(screen.getByText(ordersCopy.limit.filledHint)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ordersCopy.limit.tryNow })).toBeNull();
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: ordersCopy.limit.close }))
    );
    expect(state.cancel).toHaveBeenCalled();
  });
});
