import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { appTokens, findToken } from "@/config/tokens";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { LivePricesState } from "@/hooks/use-live-prices";
import type { PublicBalances } from "@/hooks/use-public-balances";
import { portfolioCopy } from "../copy";
import { PortfolioTokens } from "./portfolio-tokens";

const copy = portfolioCopy.tokens;
const btc = findToken("BTC");
if (!btc || btc.price.kind !== "pyth") throw new Error("Tokens missing");
const BTC_PRICE: LivePricesState = {
  status: "ready",
  prices: new Map([[btc.price.priceId.toLowerCase(), 5_000_000_000_000n]]),
};

const state = vi.hoisted(() => ({
  visible: { status: "loading" } as PublicBalances,
  hidden: { status: "loading" } as HiddenBalances,
  prices: { status: "loading" } as LivePricesState,
}));

vi.mock("@/hooks/use-public-balances", () => ({ usePublicBalances: () => state.visible }));
vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => state.hidden }));
vi.mock("@/hooks/use-live-prices", () => ({ useLivePrices: () => state.prices }));
vi.mock("@/hooks/use-local-currency", () => ({
  useLocalCurrency: () => ({ currency: "USD", setCurrency: vi.fn() }),
}));

function heldRows() {
  const table = screen.getByRole("table", { name: copy.label });
  return within(table).getAllByRole("row").slice(1);
}

function rowFor(name: string) {
  const row = heldRows().find((candidate) => within(candidate).queryByText(name));
  if (!row) throw new Error(`No row for ${name}`);
  return within(row);
}

describe("PortfolioTokens", () => {
  beforeEach(() => {
    state.visible = {
      status: "ready",
      amounts: new Map([
        ["USDT", 25_000_000n],
        ["BTC", 1_000n],
      ]),
    };
    state.hidden = { status: "revealed", amounts: new Map([["USDC", 25_000_000n]]) };
    state.prices = BTC_PRICE;
  });

  it("shows loading first", () => {
    state.hidden = { status: "loading" };
    render(<PortfolioTokens />);
    expect(document.querySelector("[aria-busy]")).not.toBeNull();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("offers a retry when balances fail to load", () => {
    const retry = vi.fn();
    state.visible = { status: "failed", retry };
    render(<PortfolioTokens />);
    expect(screen.getByRole("alert")).toHaveTextContent(portfolioCopy.failed);
    fireEvent.click(screen.getByRole("button", { name: portfolioCopy.retry }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("sorts held tokens by value with their price, balances and share", () => {
    render(<PortfolioTokens />);
    const headers = within(screen.getByRole("table", { name: copy.label }))
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent);
    expect(headers).toEqual([
      copy.token,
      copy.price,
      copy.visible,
      copy.hidden,
      copy.value,
      copy.allocation,
    ]);
    expect(heldRows().map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
      "BitcoinBTC",
      "USDC",
      "USDT",
    ]);
    const bitcoin = rowFor("Bitcoin");
    expect(bitcoin.getByText("$50,000.00")).toBeInTheDocument();
    expect(bitcoin.getByText("0.001")).toBeInTheDocument();
    expect(bitcoin.getByText("$50.00")).toBeInTheDocument();
    expect(bitcoin.getByText("50.00%")).toBeInTheDocument();
    const usdc = rowFor("USDC");
    expect(usdc.getByText("25")).toBeInTheDocument();
    expect(usdc.getByText("$25.00")).toBeInTheDocument();
    expect(usdc.getByText("25.00%")).toBeInTheDocument();
  });

  it("keeps tokens you don't hold in a closed group", () => {
    render(<PortfolioTokens />);
    const count = appTokens.length - 3;
    const summary = screen.getByText(copy.notHeld(count));
    const group = summary.closest("details");
    expect(group).not.toHaveAttribute("open");
    fireEvent.click(summary);
    expect(group).toHaveAttribute("open");
    const others = screen.getByRole("table", { name: copy.notHeld(count) });
    expect(within(others).getAllByRole("row")).toHaveLength(count);
  });

  it("tints sealed hidden balances and reveals from the column header", () => {
    const reveal = vi.fn();
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal, revealing: false };
    render(<PortfolioTokens />);
    const usdt = rowFor("USDT");
    expect(usdt.getAllByText(sharedCopy.hiddenAmount)).toHaveLength(3);
    const header = screen.getByRole("columnheader", { name: new RegExp(copy.hidden) });
    fireEvent.click(within(header).getByRole("button", { name: portfolioCopy.reveal }));
    expect(reveal).toHaveBeenCalledOnce();
    expect(rowFor("Bitcoin").getByText("66.66%")).toBeInTheDocument();
  });

  it("says so when nothing is held", () => {
    state.visible = { status: "empty" };
    state.hidden = { status: "empty" };
    render(<PortfolioTokens />);
    expect(screen.getByText(copy.noTokens)).toBeInTheDocument();
    expect(screen.getByText(copy.notHeld(appTokens.length))).toBeInTheDocument();
  });
});
