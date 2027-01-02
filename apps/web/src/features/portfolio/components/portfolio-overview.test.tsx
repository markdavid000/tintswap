import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { LivePricesState } from "@/hooks/use-live-prices";
import type { PublicBalances } from "@/hooks/use-public-balances";
import type { WalletState } from "@/hooks/use-wallet";
import { portfolioCopy } from "../copy";
import { PortfolioOverview } from "./portfolio-overview";

const copy = portfolioCopy.overview;
const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc || btc.price.kind !== "signed") throw new Error("Tokens missing");
const BTC_PRICE: LivePricesState = {
  status: "ready",
  prices: new Map([[String(btc.price.feedId), 5_000_000_000_000n]]),
  confidence: new Map(),
  closed: new Set<string>(),
};

const state = vi.hoisted(() => ({
  wallet: { status: "connected" } as WalletState,
  visible: { status: "loading" } as PublicBalances,
  hidden: { status: "loading" } as HiddenBalances,
  prices: { status: "loading" } as LivePricesState,
  writeText: (() => Promise.resolve()) as (text: string) => Promise<void>,
}));

vi.mock("@/hooks/use-wallet", () => ({ useWallet: () => ({ state: state.wallet }) }));
vi.mock("@/hooks/use-public-balances", () => ({ usePublicBalances: () => state.visible }));
vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => state.hidden }));
vi.mock("@/hooks/use-live-prices", () => ({ useLivePrices: () => state.prices }));
vi.mock("@/hooks/use-local-currency", () => ({
  useLocalCurrency: () => ({ currency: "USD", setCurrency: vi.fn() }),
}));
vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

const SLOT = "Activity from the route";

function renderOverview() {
  return render(<PortfolioOverview activity={<p>{SLOT}</p>} />);
}

function section(name: string) {
  return within(screen.getByRole("region", { name }));
}

describe("PortfolioOverview", () => {
  beforeEach(() => {
    state.wallet = { status: "connected", address: ME };
    state.visible = {
      status: "ready",
      amounts: new Map([
        ["USDT", 25_000_000n],
        ["BTC", 1_000n],
      ]),
    };
    state.hidden = { status: "revealed", amounts: new Map([["USDT", 5_000_000n]]) };
    state.prices = BTC_PRICE;
  });

  it("shows loading until balances and prices arrive", () => {
    state.prices = { status: "loading" };
    renderOverview();
    expect(
      screen.getByRole("region", { name: copy.total }).querySelector("[aria-busy]")
    ).not.toBeNull();
    expect(document.querySelectorAll("[aria-busy]").length).toBeGreaterThanOrEqual(2);
  });

  it("totals visible and revealed hidden balances and lists the top tokens by value", () => {
    renderOverview();
    expect(section(copy.total).getByText("$80.00")).toBeInTheDocument();
    expect(screen.queryByText(copy.hiddenChip)).not.toBeInTheDocument();
    const rows = section(copy.topTokens).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByText(/^(USDT|Bitcoin)$/).textContent)).toEqual([
      "Bitcoin",
      "USDT",
    ]);
    expect(within(rows[0] as HTMLElement).getByText("$50.00")).toBeInTheDocument();
    expect(
      within(rows[0] as HTMLElement).getByRole("meter", {
        name: portfolioCopy.shareOfTotal("62.5%"),
      })
    ).toHaveAttribute("aria-valuenow", "62.5");
    expect(within(rows[1] as HTMLElement).getByText("$30.00")).toBeInTheDocument();
  });

  it("counts only visible balances while hidden ones are sealed, and offers a reveal", async () => {
    const reveal = vi.fn();
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal, revealing: false };
    renderOverview();
    const total = section(copy.total);
    expect(total.getByText("$75.00")).toBeInTheDocument();
    expect(total.getByText(copy.hiddenChip)).toBeInTheDocument();
    expect(total.queryByText(copy.hiddenNote(1))).not.toBeInTheDocument();
    fireEvent.click(total.getByRole("button", { name: copy.hiddenAbout }));
    expect(await screen.findByText(copy.hiddenNote(1))).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    fireEvent.click(total.getByRole("button", { name: portfolioCopy.reveal }));
    expect(reveal).toHaveBeenCalledOnce();
    expect(section(copy.topTokens).getAllByText(sharedCopy.hiddenAmount).length).toBe(2);
  });

  it("points an empty wallet to free tokens", () => {
    state.visible = { status: "empty" };
    state.hidden = { status: "empty" };
    renderOverview();
    expect(section(copy.total).getByText("$0.00")).toBeInTheDocument();
    expect(section(copy.topTokens).getByText(copy.noTokens)).toBeInTheDocument();
    expect(section(copy.topTokens).getByRole("link", { name: copy.getTokens })).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("offers a retry when a read fails", () => {
    const retry = vi.fn();
    state.prices = { status: "failed", retry };
    renderOverview();
    const alerts = screen.getAllByRole("alert");
    expect(alerts.some((alert) => alert.textContent?.includes(portfolioCopy.failed))).toBe(true);
    fireEvent.click(section(copy.total).getByRole("button", { name: portfolioCopy.retry }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("shows the activity the route passes in, next to the top tokens", () => {
    renderOverview();
    expect(screen.getByText(SLOT)).toBeInTheDocument();
  });

  it("links the quick actions and shows the address to receive", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    renderOverview();
    const actions = within(screen.getByRole("navigation", { name: copy.actions }));
    expect(actions.getByRole("link", { name: copy.send })).toHaveAttribute("href", "/send");
    expect(actions.getByRole("link", { name: copy.shield })).toHaveAttribute("href", "/shield");
    expect(actions.getByRole("link", { name: copy.swap })).toHaveAttribute("href", "/swap");
    fireEvent.click(actions.getByRole("button", { name: copy.receive }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("0x300F…Ac77")).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: portfolioCopy.receive.copy }));
    expect(writeText).toHaveBeenCalledWith(ME);
  });
});
