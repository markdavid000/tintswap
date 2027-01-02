import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { listedTokens, findToken } from "@/config/tokens";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { LivePricesState } from "@/hooks/use-live-prices";
import type { PublicBalances } from "@/hooks/use-public-balances";
import { portfolioCopy } from "../copy";
import { PortfolioTokens } from "./portfolio-tokens";

const copy = portfolioCopy.tokens;
const btc = findToken("BTC");
if (!btc || btc.price.kind !== "signed") throw new Error("Tokens missing");
const BTC_PRICE: LivePricesState = {
  status: "ready",
  prices: new Map([[String(btc.price.feedId), 5_000_000_000_000n]]),
  confidence: new Map(),
  closed: new Set<string>(),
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

function groups() {
  const table = screen.getByRole("table", { name: copy.label });
  return within(table).getAllByRole("rowgroup");
}

function heldRows() {
  const [, held] = groups();
  if (!held) throw new Error("Held rows missing");
  return within(held).getAllByRole("row");
}

const share = (text: string) => ({ name: portfolioCopy.shareOfTotal(text) });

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
      copy.share,
    ]);
    expect(heldRows().map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
      "BitcoinBTC",
      "USDC",
      "USDT",
    ]);
    const bitcoin = rowFor("Bitcoin");
    expect(bitcoin.getByText("$50K")).toHaveAttribute("title", "$50,000.00");
    expect(bitcoin.getByText("0.001")).toBeInTheDocument();
    expect(bitcoin.getByText("$50.00")).toBeInTheDocument();
    expect(bitcoin.getByRole("meter", share("50%"))).toBeInTheDocument();
    const usdc = rowFor("USDC");
    expect(usdc.getByText("25")).toBeInTheDocument();
    expect(usdc.getByText("$25.00")).toBeInTheDocument();
    expect(usdc.getByRole("meter", share("25%"))).toBeInTheDocument();
  });

  it("keeps tokens you don't hold in a closed group under the same columns", () => {
    render(<PortfolioTokens />);
    const count = listedTokens.length - 3;
    const toggle = screen.getByRole("button", { name: copy.notHeld(count) });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const [, , others] = groups();
    if (!others) throw new Error("Group missing");
    expect(within(others).getAllByRole("row")).toHaveLength(1);
    const folded = others.querySelectorAll("tr[data-state]");
    expect(folded).toHaveLength(count);
    for (const row of folded) expect(row).toHaveAttribute("data-state", "closed");
    fireEvent.click(toggle);
    for (const row of folded) expect(row).toHaveAttribute("data-state", "open");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(within(others).getAllByRole("row")).toHaveLength(count + 1);
    fireEvent.click(toggle);
    expect(within(others).getAllByRole("row")).toHaveLength(1);
  });

  it("lines every heading up with its column in one table", () => {
    render(<PortfolioTokens />);
    const headers = within(screen.getByRole("table", { name: copy.label })).getAllByRole(
      "columnheader"
    );
    for (const header of headers) expect(header).toHaveClass("text-sm", "font-semibold", "px-4");
    const [token, ...numbers] = headers;
    expect(token).toHaveClass("text-left");
    for (const header of numbers) expect(header).toHaveClass("text-right");
    for (const row of heldRows()) {
      const name = within(row).getByRole("rowheader");
      const cells = within(row).getAllByRole("cell");
      expect(cells).toHaveLength(numbers.length);
      expect(name).toHaveClass("text-left", "px-4");
      for (const cell of cells) expect(cell).toHaveClass("text-right", "px-4");
    }
  });

  it("shortens long balances and keeps the full amount in the tooltip", () => {
    state.visible = { status: "ready", amounts: new Map([["USDT", 1_234_567_891_234n]]) };
    render(<PortfolioTokens />);
    expect(rowFor("USDT").getByText("1.23M")).toHaveAttribute("title", "1,234,567.891234");
  });

  it("tints sealed hidden balances and offers one reveal above the table", () => {
    const reveal = vi.fn();
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal, revealing: false };
    render(<PortfolioTokens />);
    const usdt = rowFor("USDT");
    expect(usdt.getAllByText(sharedCopy.hiddenAmount)).toHaveLength(3);
    expect(screen.getByText(portfolioCopy.overview.hiddenChip)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: portfolioCopy.reveal }));
    expect(reveal).toHaveBeenCalledOnce();
    expect(rowFor("Bitcoin").getByRole("meter", share("66.7%"))).toBeInTheDocument();
  });

  it("says so when nothing is held", () => {
    state.visible = { status: "empty" };
    state.hidden = { status: "empty" };
    render(<PortfolioTokens />);
    expect(screen.getByText(copy.noTokens)).toBeInTheDocument();
    expect(screen.getByText(copy.notHeld(listedTokens.length))).toBeInTheDocument();
  });
});
