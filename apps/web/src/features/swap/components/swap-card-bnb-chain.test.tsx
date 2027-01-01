import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { OFFICIAL_FAUCET_URL } from "@/config/chain";
import { findToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import type { LivePricesState } from "@/hooks/use-live-prices";
import type * as publicBalance from "@/hooks/use-public-balance";
import type { PublicBalance } from "@/hooks/use-public-balance";
import type { WalletState } from "@/hooks/use-wallet";
import type { SwapOutcome } from "../hooks/use-swap";
import type { SwapResult } from "../hooks/use-swap-result";
import { swapCopy } from "../copy";
import { SwapCard } from "./swap-card";

const USDT_FEED = "0x2b89b9dc8fdf9f34709a5b106b472f0f39bb6ca9ce04b0fd7f2e971688e2e53b";
const BTC_FEED = "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43";

const state = vi.hoisted(() => ({
  prices: { status: "loading" } as LivePricesState,
  wallet: { status: "disconnected" } as WalletState,
  balance: { status: "none" } as HiddenBalance,
  visible: { status: "none" } as PublicBalance,
  visibleFor: [] as unknown[],
  swapStart: vi.fn(),
  swapDone: null as ((outcome: SwapOutcome) => void) | null,
  result: { status: "loading" } as SwapResult,
}));

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});
vi.mock("@/hooks/use-hidden-balance", () => ({ useHiddenBalance: () => state.balance }));
vi.mock("@/hooks/use-public-balance", async (original) => ({
  ...(await original<typeof publicBalance>()),
  usePublicBalance: (token: unknown) => {
    state.visibleFor.push(token);
    return token ? state.visible : { status: "none" };
  },
}));
vi.mock("@/hooks/use-hidden-balances", () => ({
  useHiddenBalances: () => ({ status: "none" }),
}));
vi.mock("../hooks/use-swap", () => ({
  useSwap: (onDone: (outcome: SwapOutcome) => void) => {
    state.swapDone = onDone;
    return { start: state.swapStart, working: false, label: swapCopy.swapping };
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
    switchNetwork: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <SwapCard />
    </QueryClientProvider>
  );
  return {
    ...view,
    refresh: () =>
      view.rerender(
        <QueryClientProvider client={client}>
          <SwapCard />
        </QueryClientProvider>
      ),
  };
}

function openPicker(side: string) {
  fireEvent.click(screen.getByRole("button", { name: swapCopy.pickToken(side) }));
  return screen.getByRole("dialog");
}

function showTab(dialog: HTMLElement, pool: "tintswap" | "bnb-chain") {
  fireEvent.click(within(dialog).getByRole("radio", { name: sharedCopy.tabs[pool] }));
}

function pickBnbChainPair() {
  const sell = openPicker(swapCopy.sell);
  showTab(sell, "bnb-chain");
  const bnbChain = within(sell).getByRole("region", { name: sharedCopy.pools["bnb-chain"] });
  fireEvent.click(within(bnbChain).getByRole("button", { name: /BNB Chain USDT/ }));
  const buy = openPicker(swapCopy.buy);
  fireEvent.click(within(buy).getByRole("button", { name: /BNB Chain BTCB/ }));
}

function typeSell(amount: string) {
  fireEvent.change(screen.getByLabelText(swapCopy.amountLabel(swapCopy.sell)), {
    target: { value: amount },
  });
}

describe("SwapCard with BNB Chain tokens", () => {
  beforeEach(() => {
    state.prices = {
      status: "ready",
      prices: new Map([
        [USDT_FEED, 100_000_000n],
        [BTC_FEED, 5_000_000_000_000n],
      ]),
      confidence: new Map([
        [USDT_FEED, 0n],
        [BTC_FEED, 0n],
      ]),
    };
    state.wallet = { status: "connected", address: "0x00000000000000000000000000000000000000a1" };
    state.balance = { status: "revealed", amount: 500_000_000n };
    state.visible = { status: "ready", amount: 3_000_000n };
    state.visibleFor = [];
    state.swapStart.mockReset();
    state.result = { status: "loading" };
  });

  it("lists TintSwap and BNB Chain tokens in two tabs, with BNB Chain names", () => {
    renderCard();
    const dialog = openPicker(swapCopy.sell);
    const tintswap = within(dialog).getByRole("region", { name: sharedCopy.pools.tintswap });
    expect(within(tintswap).getByRole("button", { name: /Bitcoin/ })).toBeEnabled();
    expect(within(tintswap).queryByText(/BNB Chain/)).not.toBeInTheDocument();
    showTab(dialog, "bnb-chain");
    const bnbChain = within(dialog).getByRole("region", { name: sharedCopy.pools["bnb-chain"] });
    expect(within(bnbChain).getAllByRole("button")).toHaveLength(5);
    expect(within(bnbChain).queryByRole("button", { name: /BNB Chain XRP/ })).toBeNull();
    expect(within(bnbChain).getByRole("button", { name: /BNB Chain USDT/ })).toBeEnabled();
  });

  it("keeps a swap inside the group of the token already picked", () => {
    renderCard();
    const buy = openPicker(swapCopy.buy);
    expect(within(buy).getByRole("radio", { name: sharedCopy.tabs.tintswap })).toBeChecked();
    expect(within(buy).getByRole("radio", { name: sharedCopy.tabs["bnb-chain"] })).toBeDisabled();
    expect(within(buy).queryByRole("button", { name: /BNB Chain BTCB/ })).toBeNull();
    fireEvent.keyDown(buy, { key: "Escape" });
    pickBnbChainPair();
    const again = openPicker(swapCopy.buy);
    expect(within(again).getByRole("radio", { name: sharedCopy.tabs["bnb-chain"] })).toBeChecked();
    expect(within(again).getByRole("radio", { name: sharedCopy.tabs.tintswap })).toBeDisabled();
    expect(within(again).queryByRole("button", { name: /Bitcoin/ })).toBeNull();
  });

  it("offers only popular tokens from the same group", () => {
    renderCard();
    pickBnbChainPair();
    expect(
      screen.queryByRole("button", { name: swapCopy.quickPick("Bitcoin") })
    ).not.toBeInTheDocument();
  });

  it("blocks amounts above the per swap limit and allows ones below it", () => {
    renderCard();
    pickBnbChainPair();
    typeSell("25");
    expect(
      screen.getByRole("button", { name: swapCopy.button.overLimit("20", "BNB Chain USDT") })
    ).toBeDisabled();
    typeSell("5");
    expect(screen.getByRole("button", { name: swapCopy.button.review })).toBeEnabled();
  });

  it("offers swapping from the visible balance only for BNB Chain tokens", () => {
    renderCard();
    expect(screen.queryByRole("radiogroup", { name: swapCopy.payFrom })).not.toBeInTheDocument();
    pickBnbChainPair();
    const from = screen.getByRole("radiogroup", { name: swapCopy.payFrom });
    expect(within(from).getByRole("radio", { name: swapCopy.fromOptions.hidden })).toBeChecked();
    expect(screen.queryByText(swapCopy.visibleNote)).not.toBeInTheDocument();
  });

  it("swaps a visible balance in one go and says the amounts show on the way", async () => {
    renderCard();
    pickBnbChainPair();
    fireEvent.click(screen.getByRole("radio", { name: swapCopy.fromOptions.visible }));
    expect(screen.queryByText(swapCopy.visibleNote)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: swapCopy.visibleAbout }));
    expect(await screen.findByText(swapCopy.visibleNote)).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.getByText(swapCopy.balance("3", "USDT"))).toBeInTheDocument();
    typeSell("4");
    expect(screen.getByRole("button", { name: swapCopy.button.notEnough("USDT") })).toBeDisabled();
    typeSell("2");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    fireEvent.click(screen.getByRole("button", { name: swapCopy.review.confirm }));
    expect(state.swapStart).toHaveBeenCalledWith(
      expect.objectContaining({ from: "visible", amount: 2_000_000n }),
      "auto"
    );
  });

  it("tells a visible swap that came back where the tokens went", () => {
    const cusdt = findToken("BSC_USDT");
    const cbtcb = findToken("BSC_BTCB");
    if (!cusdt || !cbtcb) throw new Error("BNB Chain tokens are missing.");
    const view = renderCard();
    pickBnbChainPair();
    typeSell("5");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    state.result = { status: "returned", refunded: 5_000_000n };
    act(() =>
      state.swapDone?.({
        from: "visible",
        sold: cusdt,
        bought: cbtcb,
        received: "0xaa",
        refunded: "0xbb",
        receipt: "0xabc",
      })
    );
    view.refresh();
    expect(screen.getByText(swapCopy.result.cameBackHidden)).toBeInTheDocument();
  });

  it("sends a wallet with none of a BNB Chain token to the BNB Chain faucet", () => {
    state.balance = { status: "revealed", amount: 0n };
    renderCard();
    pickBnbChainPair();
    expect(screen.getByRole("link", { name: swapCopy.button.getTokens("USDT") })).toHaveAttribute(
      "href",
      OFFICIAL_FAUCET_URL
    );
  });

  it("says plainly when the BNB Chain pool could not fill a swap", () => {
    const cusdt = findToken("BSC_USDT");
    const cbtcb = findToken("BSC_BTCB");
    if (!cusdt || !cbtcb) throw new Error("BNB Chain tokens are missing.");
    const view = renderCard();
    pickBnbChainPair();
    typeSell("5");
    fireEvent.click(screen.getByRole("button", { name: swapCopy.button.review }));
    state.result = { status: "returned", refunded: 5_000_000n };
    act(() =>
      state.swapDone?.({
        from: "hidden",
        sold: cusdt,
        bought: cbtcb,
        received: "0xaa",
        refunded: "0xbb",
        receipt: "0xabc",
      })
    );
    view.refresh();
    expect(screen.getByText(swapCopy.result.returnedTitle)).toBeInTheDocument();
    expect(screen.getByText(swapCopy.result.returnedBody)).toBeInTheDocument();
    expect(screen.getByText(swapCopy.result.cameBack("5", "USDT"))).toBeInTheDocument();
    expect(screen.queryByText(swapCopy.result.filledTitle)).not.toBeInTheDocument();
  });
});
