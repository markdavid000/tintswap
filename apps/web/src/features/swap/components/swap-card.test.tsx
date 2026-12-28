import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LivePricesState } from "@/hooks/use-live-prices";
import type { WalletState } from "@/hooks/use-wallet";
import { swapCopy } from "../copy";
import { SwapCard } from "./swap-card";

const EUR_ID = "0xa995d00bb36a63cef7fd2c287dc105fc8f3d93779f062f09551b0af3e81ec30b";
const BTC_ID = "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43";

const state = vi.hoisted(() => ({
  prices: { status: "loading" } as LivePricesState,
  wallet: { status: "disconnected" } as WalletState,
  switchNetwork: vi.fn(),
}));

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
    state.prices = { status: "ready", prices: new Map([[BTC_ID, 5_000_000_000_000n]]) };
    state.wallet = { status: "disconnected" };
  });

  it("walks the main button from picking a token to connecting a wallet", () => {
    render(<SwapCard />);
    expect(screen.getByRole("button", { name: swapCopy.button.selectToken })).toBeDisabled();
    pickBitcoin();
    expect(screen.getByRole("button", { name: swapCopy.button.enterAmount })).toBeDisabled();
    typeSell("1000");
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.buy))).toHaveValue("0.01994");
    expect(screen.getByText(swapCopy.rate("BTC", "50,000", "USDT"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: swapCopy.button.connect })).toBeEnabled();
  });

  it("refuses letters and asks to switch network on the wrong chain", () => {
    state.wallet = {
      status: "wrong-network",
      address: "0x0000000000000000000000000000000000000001",
    };
    render(<SwapCard />);
    pickBitcoin();
    typeSell("12a");
    expect(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell))).toHaveValue("");
    typeSell("10");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });

  it("says when a market is closed and when prices are still loading", () => {
    state.prices = { status: "ready", prices: new Map() };
    render(<SwapCard />);
    fireEvent.click(screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) }));
    fireEvent.click(screen.getByRole("button", { name: /Tesla/ }));
    typeSell("10");
    expect(
      screen.getByRole("button", { name: swapCopy.button.marketClosed("Tesla") })
    ).toBeDisabled();
  });

  it("opens the review with both views once connected", () => {
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    render(<SwapCard />);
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

  it("picks the token to buy from the floating tokens on the home page", () => {
    render(<SwapCard stage />);
    fireEvent.click(screen.getByRole("button", { name: swapCopy.orbLabel("Bitcoin") }));
    expect(
      screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) })
    ).toHaveTextContent("BTC");
  });

  it("shows values in euros when that is the chosen currency", () => {
    window.localStorage.setItem("tintswap-currency", "EUR");
    state.prices = { status: "ready", prices: new Map([[EUR_ID, 125_000_000n]]) };
    render(<SwapCard />);
    typeSell("1000");
    expect(screen.getByText("€800.00")).toBeInTheDocument();
  });

  it("shows no value in euros until the euro price arrives", () => {
    window.localStorage.setItem("tintswap-currency", "EUR");
    render(<SwapCard />);
    typeSell("1000");
    expect(screen.queryByText(/€/)).not.toBeInTheDocument();
    expect(screen.queryByText("$1,000.00")).not.toBeInTheDocument();
  });

  it("picks a popular token straight from the buy box", () => {
    render(<SwapCard />);
    const picks = screen.getByRole("group", { name: swapCopy.quickPicks });
    expect(within(picks).queryByRole("button", { name: swapCopy.quickPick("USDT") })).toBeNull();
    fireEvent.click(within(picks).getByRole("button", { name: swapCopy.quickPick("Bitcoin") }));
    expect(
      screen.getByRole("button", { name: swapCopy.pickToken(swapCopy.buy) })
    ).toHaveTextContent("BTC");
    expect(within(picks).queryByRole("button", { name: swapCopy.quickPick("Bitcoin") })).toBeNull();
  });
});
