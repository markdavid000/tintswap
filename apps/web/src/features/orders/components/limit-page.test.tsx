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
vi.mock("@/hooks/use-zama", () => ({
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
  open: true,
  expiresAt: 4_000_000_000n,
  tokenA: usdt.confidentialAddress,
  tokenB: btc.confidentialAddress,
  sellsA: pad("0x04"),
  amount: pad("0x01"),
  limitPrice: pad("0x02"),
  filled: pad("0x03"),
};

const UNIT = 10n ** 12n;
const copy = ordersCopy.limit;
const BTC_UNIT = 10n ** BigInt(btc.decimals);

function before(first: HTMLElement, second: HTMLElement) {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
}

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
    state.hidden = { status: "revealed", amount: BTC_UNIT };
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
    expect(screen.queryByRole("button", { name: copy.place })).toBeNull();
    expect(screen.getByRole("link", { name: sharedCopy.tradeTabs.limit })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  it("lays the card out like the swap: price, you sell, you buy, expires, then one button", () => {
    renderPage();
    const price = screen.getByLabelText(copy.priceInput("BTC", "USDT"));
    const sell = screen.getByLabelText(ordersCopy.amountLabel(copy.sell));
    const buy = screen.getByLabelText(ordersCopy.amountLabel(copy.buy));
    const expires = screen.getByRole("radiogroup", { name: copy.expires });
    const button = screen.getByRole("button", { name: ordersCopy.button.enterAmount });
    expect(screen.getByText(copy.when)).toBeInTheDocument();
    expect(screen.getByText(copy.worth)).toBeInTheDocument();
    expect(price).toHaveValue("95000");
    for (const label of [copy.market, copy.shift(1), copy.shift(5), copy.shift(10)]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: copy.market })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("radio", { name: copy.expiry["7d"] })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    expect(before(price, sell) && before(sell, buy) && before(buy, expires)).toBe(true);
    expect(before(expires, button)).toBe(true);
    expect(button).toBeDisabled();
  });

  it("shows no notes on the card and keeps the details behind the info button", async () => {
    renderPage();
    expect(screen.queryByText(copy.info)).toBeNull();
    expect(screen.queryByText(/every 30 minutes/)).toBeNull();
    fireEvent.mouseEnter(screen.getByRole("button", { name: copy.infoLabel }));
    expect(await screen.findByText(copy.info)).toBeInTheDocument();
  });

  it("sells at the price picked from the live price and shows what you get", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.sell)), {
      target: { value: "0.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.shift(5) }));
    expect(screen.getByLabelText(copy.priceInput("BTC", "USDT"))).toHaveValue("99750");
    expect(screen.getByLabelText(ordersCopy.amountLabel(copy.buy))).toHaveAttribute(
      "title",
      "49,875"
    );
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    fireEvent.click(screen.getByRole("button", { name: copy.place }));
    expect(state.place).toHaveBeenCalledWith(
      {
        sell: btc,
        buy: usdt,
        amount: BTC_UNIT / 2n,
        rate: 99_750n * UNIT,
        expiresAt: 1_800_000_000n + 7n * 86_400n - 300n,
      },
      "auto"
    );
    vi.restoreAllMocks();
  });

  it("turns the price the other way round without changing what you sell", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: copy.flipPrice }));
    const price = screen.getByLabelText(copy.priceInput("USDT", "BTC"));
    expect(price).toHaveValue("0.0000105263");
    expect(screen.getByRole("button", { name: copy.shift(-5) })).toBeInTheDocument();
    fireEvent.change(price, { target: { value: "0.00001" } });
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.sell)), {
      target: { value: "1" },
    });
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    fireEvent.click(screen.getByRole("button", { name: copy.place }));
    expect(state.place).toHaveBeenCalledWith(
      expect.objectContaining({ sell: btc, buy: usdt, rate: 100_000n * UNIT }),
      "auto"
    );
    vi.restoreAllMocks();
  });

  it("swaps the two tokens and lets the order end sooner", () => {
    state.hidden = { status: "revealed", amount: 1_000_000_000n };
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: copy.flipTokens }));
    expect(screen.getByLabelText(copy.priceInput("USDT", "BTC"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: copy.expiry["3d"] }));
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.sell)), {
      target: { value: "10" },
    });
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    fireEvent.click(screen.getByRole("button", { name: copy.place }));
    expect(state.place).toHaveBeenCalledWith(
      expect.objectContaining({
        sell: usdt,
        buy: btc,
        amount: 10_000_000n,
        expiresAt: 1_800_000_000n + 3n * 86_400n,
      }),
      "auto"
    );
    vi.restoreAllMocks();
  });

  it("asks for a price once the typed one is cleared", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.sell)), {
      target: { value: "0.1" },
    });
    fireEvent.change(screen.getByLabelText(copy.priceInput("BTC", "USDT")), {
      target: { value: "" },
    });
    expect(screen.getByRole("button", { name: ordersCopy.button.enterPrice })).toBeDisabled();
  });

  it("says when the balance is too low", () => {
    state.hidden = { status: "revealed", amount: 1_000n };
    renderPage();
    fireEvent.change(screen.getByLabelText(ordersCopy.amountLabel(copy.sell)), {
      target: { value: "5" },
    });
    expect(screen.getByRole("button", { name: ordersCopy.button.notEnough("BTC") })).toBeDisabled();
  });

  it("keeps open orders closed until the button slides them out", async () => {
    renderPage();
    const toggle = screen.getByRole("button", { name: copy.panelName(0) });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect((await screen.findByText(copy.empty)).closest("[inert]")).not.toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(copy.empty).closest("[inert]")).toBeNull();
  });

  it("counts open orders on the button", async () => {
    listWith([ORDER]);
    renderPage();
    const toggle = await screen.findByRole("button", { name: copy.panelName(1) });
    expect(within(toggle).getByText("1")).toBeInTheDocument();
  });

  it("offers a retry when the orders can't load", async () => {
    state.read.mockRejectedValue(new Error("down"));
    renderPage();
    expect(await screen.findByText(ordersCopy.listFailed)).toBeInTheDocument();
  });

  it("shows the pair with a hidden direction until revealed", async () => {
    listWith([ORDER]);
    renderPage();
    const row = (await screen.findByText(ordersCopy.pair("USDT", "BTC"))).closest("li");
    if (!row) throw new Error("no row");
    expect(within(row).getByText(ordersCopy.hiddenDirection)).toBeInTheDocument();
    expect(within(row).getAllByText(sharedCopy.hiddenAmount)).toHaveLength(3);
    fireEvent.click(within(row).getByRole("button", { name: ordersCopy.reveal }));
    expect(state.grant).toHaveBeenCalled();
    fireEvent.click(within(row).getByRole("button", { name: copy.tryNow }));
    expect(state.tryNow).toHaveBeenCalled();
  });

  it("shows the direction, amount, price and whether it filled once revealed", async () => {
    state.permit = "granted";
    state.decrypted = {
      [pad("0x04")]: true,
      [pad("0x01")]: 0n,
      [pad("0x02")]: UNIT / 90_000n,
      [pad("0x03")]: true,
    };
    listWith([ORDER]);
    renderPage();
    expect(await screen.findByText(ordersCopy.direction("USDT", "BTC"))).toBeInTheDocument();
    expect(screen.queryByText(ordersCopy.hiddenDirection)).toBeNull();
    expect(screen.getByText(copy.filled)).toBeInTheDocument();
    expect(screen.getByText(copy.rate("BTC", "90,000", "USDT"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: copy.tryNow })).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: copy.close })));
    expect(state.cancel).toHaveBeenCalled();
  });
});
