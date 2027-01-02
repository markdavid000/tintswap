import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LivePricesState } from "@/hooks/use-live-prices";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import type * as publicBalance from "@/hooks/use-public-balance";
import { sharedCopy } from "@/components/shared/copy";
import type { WalletState } from "@/hooks/use-wallet";
import { findToken } from "@/config/tokens";
import type { SwapOutcome } from "../hooks/use-swap";
import type { SwapResult } from "../hooks/use-swap-result";
import { swapCopy } from "../copy";
import { SwapCard } from "./swap-card";

const EUR_ID = "327";
const BTC_ID = "1";

const state = vi.hoisted(() => ({
  prices: { status: "loading" } as LivePricesState,
  wallet: { status: "disconnected" } as WalletState,
  switchNetwork: vi.fn(),
  balance: { status: "none" } as HiddenBalance,
  swapStart: vi.fn(),
  swapWorking: false,
  offerSteps: false,
  swapDone: null as ((outcome: SwapOutcome) => void) | null,
  result: { status: "loading" } as SwapResult,
}));

vi.mock("@/hooks/use-hidden-balance", () => ({ useHiddenBalance: () => state.balance }));
vi.mock("@/hooks/use-public-balance", async (original) => ({
  ...(await original<typeof publicBalance>()),
  usePublicBalance: () => ({ status: "none" }),
}));
vi.mock("@/hooks/use-hidden-balances", () => ({
  useHiddenBalances: () => ({ status: "none" }),
}));
vi.mock("../hooks/use-swap", () => ({
  useSwap: (onDone: (outcome: SwapOutcome) => void) => {
    state.swapDone = onDone;
    return {
      start: state.swapStart,
      working: state.swapWorking,
      label: swapCopy.swapping,
      status: { kind: "idle" },
      offerSteps: state.offerSteps,
    };
  },
}));
vi.mock("../hooks/use-swap-result", () => ({ useSwapResult: () => state.result }));

vi.mock("@/hooks/use-live-prices", () => ({ useLivePrices: () => state.prices }));
vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [],
    connecting: false,
    connect: vi.fn(),
    switching: false,
    switchNetwork: state.switchNetwork,
    disconnect: vi.fn(),
  }),
}));

function renderCard(card: ReactElement = <SwapCard />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{card}</QueryClientProvider>);
}

function pickBitcoin() {
  fireEvent.click(screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) }));
  fireEvent.click(screen.getByRole("button", { name: /Bitcoin/ }));
}

function typeSell(amount: string) {
  fireEvent.change(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell)), {
    target: { value: amount },
  });
}

describe("SwapCard", () => {
  beforeEach(() => {
    window.localStorage.clear();
    state.prices = {
      status: "ready",
      prices: new Map([[BTC_ID, 5_000_000_000_000n]]),
      confidence: new Map([[BTC_ID, 0n]]),
      closed: new Set<string>(),
    };
    state.wallet = { status: "disconnected" };
    state.balance = { status: "none" };
    state.swapStart.mockReset();
    state.offerSteps = false;
    state.swapWorking = false;
    state.result = { status: "loading" };
  });

  it("walks the main button from picking a token to connecting a wallet", () => {
    renderCard(<SwapCard />);
    expect(screen.getByRole("button", { name: swapCopy.button.selectToken })).toBeDisabled();
    pickBitcoin();
    expect(screen.getByRole("button", { name: swapCopy.button.enterAmount })).toBeDisabled();
    typeSell("1000");
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.buy))).toHaveValue("0.01994");
    expect(screen.getByText(swapCopy.rate("BTC", "50,000", "USDT"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: swapCopy.button.connect })).toBeEnabled();
  });

  it("waits for the wallet to come back after a reload instead of asking to connect", () => {
    state.wallet = { status: "loading" };
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("1000");
    expect(screen.queryByRole("button", { name: swapCopy.button.connect })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: sharedCopy.wallet.checking })).toBeDisabled();
  });

  it("quotes at the cautious side of the live price band, as the pool fills", () => {
    state.prices = {
      status: "ready",
      prices: new Map([[BTC_ID, 5_000_000_000_000n]]),
      confidence: new Map([[BTC_ID, 5_000_000_000n]]),
      closed: new Set<string>(),
    };
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("1000");
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.buy))).toHaveValue("0.01992");
    expect(screen.getByText(swapCopy.rate("BTC", "50,000", "USDT"))).toBeInTheDocument();
  });

  it("refuses letters and asks to switch network on the wrong chain", () => {
    state.wallet = {
      status: "wrong-network",
      address: "0x0000000000000000000000000000000000000001",
    };
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("12a");
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell))).toHaveValue("");
    typeSell("10");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });

  it("says when a market is closed", () => {
    state.prices = {
      status: "ready",
      prices: new Map(),
      confidence: new Map(),
      closed: new Set(["1435"]),
    };
    renderCard(<SwapCard />);
    fireEvent.click(screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) }));
    fireEvent.click(screen.getByRole("button", { name: /Tesla/ }));
    typeSell("10");
    expect(
      screen.getByRole("button", { name: swapCopy.button.marketClosed("Tesla") })
    ).toBeDisabled();
  });

  it("says when a price is unavailable even though its market is open", () => {
    state.prices = {
      status: "ready",
      prices: new Map(),
      confidence: new Map(),
      closed: new Set<string>(),
    };
    renderCard(<SwapCard />);
    fireEvent.click(screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) }));
    fireEvent.click(screen.getByRole("button", { name: /Tesla/ }));
    typeSell("10");
    expect(screen.getByRole("button", { name: swapCopy.button.noPrice("Tesla") })).toBeDisabled();
  });

  it("opens the review with both views once connected", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 5_000_000_000n };
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("1000");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: swapCopy.review.othersSee }));
    expect(
      within(dialog).getByText(swapCopy.review.pairOnly("USDT", "Bitcoin"))
    ).toBeInTheDocument();
    expect(within(dialog).getByText(swapCopy.review.directionHidden)).toBeInTheDocument();
  });

  it("shows the revealed balance of the token being sold, fills it with Max, and stops at too much", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 1_000_000_000n };
    renderCard(<SwapCard />);
    pickBitcoin();
    expect(screen.getByText(swapCopy.balance("1,000", "USDT"))).toBeInTheDocument();
    const shares = within(screen.getByRole("group", { name: swapCopy.shares }));
    fireEvent.click(shares.getByRole("button", { name: "25%" }));
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell))).toHaveValue("250");
    fireEvent.click(shares.getByRole("button", { name: "75%" }));
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell))).toHaveValue("750");
    fireEvent.click(shares.getByRole("button", { name: swapCopy.max }));
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell))).toHaveValue("1000");
    typeSell("1000.5");
    expect(screen.getByRole("button", { name: swapCopy.button.notEnough("USDT") })).toBeDisabled();
  });

  it("still offers the quick amounts at zero, where they do nothing, and sends you to the faucet", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 0n };
    renderCard(<SwapCard />);
    const shares = within(screen.getByRole("group", { name: swapCopy.shares }));
    fireEvent.click(shares.getByRole("button", { name: "50%" }));
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell))).toHaveValue("");
    expect(screen.getByRole("link", { name: swapCopy.button.getTokens("USDT") })).toHaveAttribute(
      "href",
      "/faucet"
    );
    pickBitcoin();
    typeSell("10");
    expect(
      screen.getByRole("link", { name: swapCopy.button.getTokens("USDT") })
    ).toBeInTheDocument();
  });

  it("offers no quick amounts while the balance is hidden", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "sealed", reveal: vi.fn(), revealing: false };
    renderCard(<SwapCard />);
    expect(screen.queryByRole("group", { name: swapCopy.shares })).not.toBeInTheDocument();
  });

  it("asks to reveal the balance before swapping, so it can't swap more than you hold", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    const reveal = vi.fn();
    state.balance = { status: "sealed", reveal, revealing: false };
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("10");
    expect(screen.queryByRole("button", { name: swapCopy.button.review })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.revealToSwap }));
    expect(reveal).toHaveBeenCalledOnce();
  });

  it("waits for the balance, and offers a retry when it fails", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "loading" };
    const { unmount } = renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("10");
    expect(screen.getByRole("button", { name: swapCopy.button.checkingBalance })).toBeDisabled();
    unmount();
    const retry = vi.fn();
    state.balance = { status: "failed", retry };
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("10");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.balanceFailed }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("swaps from the review with the amounts and limits shown", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 5_000_000_000n };
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("1000");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: swapCopy.review.confirm })
    );
    const usdt = findToken("USDT");
    const btc = findToken("BTC");
    expect(state.swapStart).toHaveBeenCalledWith(
      {
        sell: usdt,
        buy: btc,
        amount: 1_000_000_000n,
        minimum: 19_840n,
        deadlineMinutes: 20,
        from: "hidden",
      },
      "auto"
    );
    expect(screen.queryByRole("button", { name: sharedCopy.wallet.stepByStep })).toBeNull();
  });

  it("offers to confirm step by step after the one confirmation was turned down", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 5_000_000_000n };
    state.offerSteps = true;
    renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("1000");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: sharedCopy.wallet.stepByStep,
      })
    );
    expect(state.swapStart).toHaveBeenCalledWith(
      expect.objectContaining({ from: "hidden", amount: 1_000_000_000n }),
      "steps"
    );
  });

  it("stays open while swapping and while the result is revealed, then closes once done", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 5_000_000_000n };
    const usdt = findToken("USDT");
    const btc = findToken("BTC");
    if (!usdt || !btc) throw new Error("Swap tokens are missing.");
    state.swapWorking = true;
    const { rerender } = renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("1000");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    state.swapWorking = false;
    state.result = { status: "loading" };
    act(() =>
      state.swapDone?.({
        from: "hidden",
        sold: usdt,
        bought: btc,
        received: "0xaa",
        refunded: "0xbb",
        receipt: "0xabc",
      })
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    state.result = { status: "filled", received: 19_940n };
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <SwapCard />
      </QueryClientProvider>
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows what arrived after a filled swap, and says plainly when the tokens came back", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 5_000_000_000n };
    const usdt = findToken("USDT");
    const btc = findToken("BTC");
    if (!usdt || !btc) throw new Error("Swap tokens are missing.");
    state.result = { status: "filled", received: 19_940n };
    const { rerender } = renderCard(<SwapCard />);
    pickBitcoin();
    typeSell("1000");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    act(() =>
      state.swapDone?.({
        from: "hidden",
        sold: usdt,
        bought: btc,
        received: "0xaa",
        refunded: "0xbb",
        receipt: "0xabc",
      })
    );
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText(swapCopy.result.received("0.01994", "BTC"))
    ).toBeInTheDocument();
    const receipt = within(dialog).getByRole("link", { name: swapCopy.result.viewReceipt });
    expect(receipt).toHaveAttribute("href", "https://testnet.bscscan.com/tx/0xabc");
    expect(receipt).toHaveAttribute("target", "_blank");
    state.result = { status: "returned", refunded: 1_000_000_000n };
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <SwapCard />
      </QueryClientProvider>
    );
    expect(screen.getByText(swapCopy.result.returnedBody)).toBeInTheDocument();
    expect(screen.getByText(swapCopy.result.cameBack("1,000", "USDT"))).toBeInTheDocument();
  });

  it("picks the token to buy from the floating tokens on the home page", () => {
    renderCard(<SwapCard stage />);
    fireEvent.click(screen.getByRole("button", { name: swapCopy.orbLabel("Bitcoin") }));
    expect(
      screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) })
    ).toHaveTextContent("BTC");
  });

  it("shows values in euros when that is the chosen currency", () => {
    window.localStorage.setItem("tintswap-currency", "EUR");
    state.prices = {
      status: "ready",
      prices: new Map([[EUR_ID, 125_000_000n]]),
      confidence: new Map([[EUR_ID, 0n]]),
      closed: new Set<string>(),
    };
    renderCard(<SwapCard />);
    typeSell("1000");
    expect(screen.getByText("€800.00")).toBeInTheDocument();
  });

  it("shows no value in euros until the euro price arrives", () => {
    window.localStorage.setItem("tintswap-currency", "EUR");
    renderCard(<SwapCard />);
    typeSell("1000");
    expect(screen.queryByText(/€/)).not.toBeInTheDocument();
    expect(screen.queryByText("$1,000.00")).not.toBeInTheDocument();
  });

  it("picks a popular token straight from the buy box", () => {
    renderCard(<SwapCard />);
    const picks = screen.getByRole("group", { name: swapCopy.quickPicks });
    expect(within(picks).queryByRole("button", { name: swapCopy.quickPick("USDT") })).toBeNull();
    fireEvent.click(within(picks).getByRole("button", { name: swapCopy.quickPick("Bitcoin") }));
    expect(
      screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) })
    ).toHaveTextContent("BTC");
    expect(within(picks).queryByRole("button", { name: swapCopy.quickPick("Bitcoin") })).toBeNull();
  });
});

describe("PriceChart", () => {
  const history = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    state.prices = {
      status: "ready",
      prices: new Map([[BTC_ID, 5_000_000_000_000n]]),
      confidence: new Map([[BTC_ID, 0n]]),
      closed: new Set<string>(),
    };
    state.wallet = { status: "disconnected" };
    history.mockReset();
    history.mockImplementation(async () =>
      Response.json({
        points: [
          [1000, 48000],
          [2000, 47900],
          [3000, 48100],
        ],
      })
    );
    vi.stubGlobal("fetch", history);
  });

  afterEach(() => vi.unstubAllGlobals());

  async function openBitcoinChart() {
    renderCard();
    pickBitcoin();
    fireEvent.click(screen.getByRole("button", { name: swapCopy.chart.show }));
    return screen.findByRole("slider", { name: swapCopy.chart.explore });
  }

  it("shows the real price history of the token being bought when selling a dollar coin", async () => {
    expect(history).not.toHaveBeenCalled();
    const slider = await openBitcoinChart();
    expect(history).toHaveBeenCalledWith("/api/history?token=BTC&range=1D", expect.anything());
    const chart = screen.getByRole("region", { name: swapCopy.chart.label("Bitcoin") });
    expect(within(chart).getByText("$48,100.00")).toBeInTheDocument();
    expect(within(chart).getByText(swapCopy.chart.change("$100.00", "0.21%"))).toBeInTheDocument();
    expect(
      within(chart).getByText(swapCopy.chart.summary("Bitcoin", true, "0.21%", "last day"))
    ).toBeInTheDocument();
    expect(slider).toHaveClass("text-success");
    expect(window.localStorage.getItem("tintswap-chart")).toBe("open");
    expect(screen.getByRole("button", { name: swapCopy.chart.hide })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("moves along the chart with the keyboard and turns red where the price is down", async () => {
    const slider = await openBitcoinChart();
    act(() => slider.focus());
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(slider).toHaveAttribute("aria-valuenow", "1");
    expect(slider.getAttribute("aria-valuetext")).toContain("$47,900.00");
    expect(slider).toHaveClass("text-danger");
    fireEvent.keyDown(slider, { key: "Home" });
    expect(slider.getAttribute("aria-valuetext")).toContain("$48,000.00");
    fireEvent.keyDown(slider, { key: "Escape" });
    expect(slider).toHaveAttribute(
      "aria-valuetext",
      swapCopy.chart.pointAt("$48,100.00", swapCopy.chart.now)
    );
  });

  it("loads another range when one is picked", async () => {
    await openBitcoinChart();
    fireEvent.click(screen.getByRole("radio", { name: swapCopy.chart.rangeNames["1W"] }));
    await waitFor(() =>
      expect(history).toHaveBeenCalledWith("/api/history?token=BTC&range=1W", expect.anything())
    );
  });

  it("offers a retry when the history fails, and says when a range has no prices", async () => {
    history.mockImplementation(async () => new Response("down", { status: 502 }));
    renderCard();
    pickBitcoin();
    fireEvent.click(screen.getByRole("button", { name: swapCopy.chart.show }));
    expect(await screen.findByText(swapCopy.chart.failed)).toBeInTheDocument();
    history.mockImplementation(async () => Response.json({ points: [] }));
    fireEvent.click(screen.getByRole("button", { name: swapCopy.chart.retry }));
    expect(await screen.findByText(swapCopy.chart.empty)).toBeInTheDocument();
  });

  it("is not offered on the home page", () => {
    renderCard(<SwapCard stage />);
    expect(screen.queryByRole("button", { name: swapCopy.chart.show })).toBeNull();
  });
});
