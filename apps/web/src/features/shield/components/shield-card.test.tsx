import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { OFFICIAL_FAUCET_URL } from "@/config/chain";
import { findToken } from "@/config/tokens";
import type * as publicBalance from "@/hooks/use-public-balance";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import type { PublicBalance } from "@/hooks/use-public-balance";
import type { WalletState } from "@/hooks/use-wallet";
import type { ShieldOutcome } from "../hooks/use-shield";
import type * as shieldHooks from "../hooks/use-shield";
import { shieldCopy } from "../copy";
import { ShieldCard } from "./shield-card";

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const UNWRAP = `0x${"ab".repeat(32)}` as const;

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  switchNetwork: vi.fn(),
  visible: { status: "none" } as PublicBalance,
  hidden: { status: "none" } as HiddenBalance,
  start: vi.fn(),
  working: false,
  offerSteps: false,
  pending: null as null | { token: unknown; unwrapTxHash: string },
  finishStart: vi.fn(),
  done: null as ((outcome: ShieldOutcome) => void) | null,
  success: vi.fn(),
}));

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});
vi.mock("@/hooks/use-public-balance", async (original) => ({
  ...(await original<typeof publicBalance>()),
  usePublicBalance: () => state.visible,
}));
vi.mock("@/hooks/use-hidden-balance", () => ({ useHiddenBalance: () => state.hidden }));
vi.mock("@/hooks/use-public-balances", () => ({
  usePublicBalances: () => ({ status: "none" }),
}));
vi.mock("@/hooks/use-hidden-balances", () => ({
  useHiddenBalances: () => ({ status: "none" }),
}));
vi.mock("@/lib/notify", () => ({
  notify: { success: state.success, loading: vi.fn(), dismiss: vi.fn(), error: vi.fn() },
}));
vi.mock("../hooks/use-shield", async (original) => ({
  ...(await original<typeof shieldHooks>()),
  useShieldActions: (_token: unknown, _mode: unknown, onDone: (outcome: ShieldOutcome) => void) => {
    state.done = onDone;
    return {
      action: { start: state.start, working: state.working, label: shieldCopy.shielding },
      offerSteps: state.offerSteps,
      pending: state.pending,
      finishPending: { start: state.finishStart, working: false, label: shieldCopy.finishing },
    };
  },
}));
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

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ShieldCard />
    </QueryClientProvider>
  );
}

function type(amount: string, label: string = shieldCopy.from.shield) {
  fireEvent.change(screen.getByLabelText(shieldCopy.amountLabel(label)), {
    target: { value: amount },
  });
}

function pick(name: RegExp) {
  fireEvent.click(screen.getByRole("button", { name: shieldCopy.pickToken }));
  fireEvent.click(screen.getByRole("button", { name }));
}

const usdt = findToken("USDT");
const bnb = findToken("BNB");

describe("ShieldCard", () => {
  beforeEach(() => {
    state.wallet = { status: "disconnected" };
    state.visible = { status: "none" };
    state.hidden = { status: "none" };
    state.start.mockReset();
    state.finishStart.mockReset();
    state.success.mockReset();
    state.switchNetwork.mockReset();
    state.working = false;
    state.offerSteps = false;
    state.pending = null;
  });

  it("walks from an amount to connecting", () => {
    renderCard();
    expect(screen.getByRole("region", { name: shieldCopy.title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: shieldCopy.button.enterAmount })).toBeDisabled();
    type("12a");
    expect(screen.getByLabelText(shieldCopy.amountLabel(shieldCopy.from.shield))).toHaveValue("");
    type("10");
    expect(screen.getByText(shieldCopy.hiddenAmount("10", "USDT"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: shieldCopy.button.connect })).toBeEnabled();
  });

  it("waits for the wallet to come back after a reload instead of asking to connect", () => {
    state.wallet = { status: "loading" };
    renderCard();
    type("10");
    expect(
      screen.queryByRole("button", { name: shieldCopy.button.connect })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: sharedCopy.wallet.checking })).toBeDisabled();
  });

  it("asks to switch network on the wrong chain", () => {
    state.wallet = { status: "wrong-network", address: ME };
    renderCard();
    type("10");
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.button.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });

  it("shields from the visible balance with Max and refuses more than you hold", () => {
    state.wallet = { status: "connected", address: ME };
    state.visible = { status: "ready", amount: 250_000_000n };
    renderCard();
    expect(screen.getByText(shieldCopy.balance("250", "USDT"))).toBeInTheDocument();
    type("300");
    expect(
      screen.getByRole("button", { name: shieldCopy.button.notEnough("USDT") })
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.max }));
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.button.shield("USDT") }));
    expect(state.start).toHaveBeenCalledWith(
      { mode: "shield", token: usdt, amount: 250_000_000n },
      "auto"
    );
    expect(screen.queryByRole("button", { name: sharedCopy.wallet.stepByStep })).toBeNull();
  });

  it("offers to shield step by step after the one confirmation was turned down", () => {
    state.wallet = { status: "connected", address: ME };
    state.visible = { status: "ready", amount: 250_000_000n };
    state.offerSteps = true;
    renderCard();
    type("10");
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.wallet.stepByStep }));
    expect(state.start).toHaveBeenCalledWith(
      { mode: "shield", token: usdt, amount: 10_000_000n },
      "steps"
    );
  });

  it("sends you to the faucet when you hold none", () => {
    state.wallet = { status: "connected", address: ME };
    state.visible = { status: "ready", amount: 0n };
    renderCard();
    expect(screen.getByRole("link", { name: shieldCopy.button.getTokens("USDT") })).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("offers BNB Chain tokens in their own tab and their faucet when you hold none", () => {
    state.wallet = { status: "connected", address: ME };
    state.visible = { status: "ready", amount: 0n };
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.pickToken }));
    const tintswap = screen.getByRole("region", { name: sharedCopy.pools.tintswap });
    expect(within(tintswap).getByText("tUSDT")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: sharedCopy.tabs["bnb-chain"] }));
    const bnbChain = screen.getByRole("region", { name: sharedCopy.pools["bnb-chain"] });
    fireEvent.click(within(bnbChain).getByRole("button", { name: /BNB Chain USDT/ }));
    expect(screen.getByRole("link", { name: shieldCopy.button.getTokens("USDT") })).toHaveAttribute(
      "href",
      OFFICIAL_FAUCET_URL
    );
  });

  it("keeps a little BNB for fees", () => {
    state.wallet = { status: "connected", address: ME };
    state.visible = { status: "ready", amount: 10_000n };
    renderCard();
    pick(/^BNB(?! Chain)/);
    type("0.0095");
    expect(screen.getByRole("button", { name: shieldCopy.button.keepFee })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.max }));
    expect(screen.getByLabelText(shieldCopy.amountLabel(shieldCopy.from.shield))).toHaveValue(
      "0.008"
    );
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.button.shield("BNB") }));
    expect(state.start).toHaveBeenCalledWith(
      { mode: "shield", token: bnb, amount: 8_000n },
      "auto"
    );
  });

  it("unshields from the hidden balance once it is revealed", async () => {
    state.wallet = { status: "connected", address: ME };
    const reveal = vi.fn();
    state.hidden = { status: "sealed", reveal, revealing: false };
    renderCard();
    fireEvent.click(screen.getByRole("radio", { name: shieldCopy.modes.unshield }));
    type("5", shieldCopy.from.unshield);
    expect(screen.queryByText(shieldCopy.note.unshield)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.about.unshield }));
    expect(await screen.findByText(shieldCopy.note.unshield)).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.getByText(shieldCopy.visibleAmount("5", "USDT"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.button.reveal }));
    expect(reveal).toHaveBeenCalled();
  });

  it("lists visible tokens to shield and hidden tokens to unshield", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.pickToken }));
    expect(screen.getAllByText("tUSDT").length).toBeGreaterThan(0);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    fireEvent.click(screen.getByRole("radio", { name: shieldCopy.modes.unshield }));
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.pickToken }));
    expect(screen.queryByText("tUSDT")).not.toBeInTheDocument();
  });

  it("says when there is nothing hidden to unshield", () => {
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 0n };
    renderCard();
    fireEvent.click(screen.getByRole("radio", { name: shieldCopy.modes.unshield }));
    expect(
      screen.getByRole("button", { name: shieldCopy.button.nothingHidden("USDT") })
    ).toBeDisabled();
  });

  it("offers to finish a waiting unshield", () => {
    state.wallet = { status: "connected", address: ME };
    state.pending = { token: usdt, unwrapTxHash: UNWRAP };
    renderCard();
    expect(screen.getByText(shieldCopy.pending.title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: shieldCopy.pending.finish }));
    expect(state.finishStart).toHaveBeenCalledWith(UNWRAP, usdt);
  });

  it("clears the amount and confirms in a toast when it lands", () => {
    state.wallet = { status: "connected", address: ME };
    state.visible = { status: "ready", amount: 250_000_000n };
    renderCard();
    type("10");
    if (!usdt) throw new Error("USDT missing");
    act(() => state.done?.({ mode: "shield", token: usdt, amount: 10_000_000n, receipt: UNWRAP }));
    expect(screen.getByLabelText(shieldCopy.amountLabel(shieldCopy.from.shield))).toHaveValue("");
    expect(state.success).toHaveBeenCalledWith(shieldCopy.shielded("10", "USDT"), {
      id: "shield",
    });
  });
});
