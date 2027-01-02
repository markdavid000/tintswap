import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { OFFICIAL_FAUCET_URL } from "@/config/chain";
import { findToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import type { WalletState } from "@/hooks/use-wallet";
import type { SendOutcome } from "../hooks/use-send";
import type * as sendHooks from "../hooks/use-send";
import { sendCopy } from "../copy";
import { SendCard } from "./send-card";

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  switchNetwork: vi.fn(),
  hidden: { status: "none" } as HiddenBalance,
  start: vi.fn(),
  working: false,
  done: null as ((outcome: SendOutcome) => void) | null,
  success: vi.fn(),
}));

vi.mock("@/hooks/use-hidden-balance", () => ({ useHiddenBalance: () => state.hidden }));
vi.mock("@/hooks/use-hidden-balances", () => ({
  useHiddenBalances: () => ({ status: "none" }),
}));
vi.mock("@/hooks/use-public-balances", () => ({
  usePublicBalances: () => ({ status: "none" }),
}));
vi.mock("@/lib/notify", () => ({
  notify: { success: state.success, loading: vi.fn(), dismiss: vi.fn(), error: vi.fn() },
}));
vi.mock("../hooks/use-send", async (original) => ({
  ...(await original<typeof sendHooks>()),
  useSend: (_token: unknown, onDone: (outcome: SendOutcome) => void) => {
    state.done = onDone;
    return { start: state.start, working: state.working, label: sendCopy.sending };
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

const usdt = findToken("USDT");
if (!usdt) throw new Error("USDT missing");

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SendCard />
    </QueryClientProvider>
  );
}

function typeAmount(value: string) {
  fireEvent.change(screen.getByLabelText(sendCopy.amountField), { target: { value } });
}

function typeTo(value: string) {
  fireEvent.change(screen.getByLabelText(sendCopy.toField), { target: { value } });
}

function mainButton(name: string) {
  return screen.getByRole("button", { name });
}

describe("SendCard", () => {
  beforeEach(() => {
    state.wallet = { status: "disconnected" };
    state.hidden = { status: "none" };
    state.start.mockReset();
    state.success.mockReset();
    state.switchNetwork.mockReset();
    state.working = false;
  });

  it("walks from an amount and address to connecting, refusing bad input", () => {
    renderCard();
    expect(mainButton(sendCopy.button.enterAmount)).toBeDisabled();
    typeAmount("12a");
    expect(screen.getByLabelText(sendCopy.amountField)).toHaveValue("");
    typeAmount("10");
    expect(mainButton(sendCopy.button.enterAddress)).toBeDisabled();
    typeTo("not a wallet");
    expect(mainButton(sendCopy.button.badAddress)).toBeDisabled();
    typeTo(FRIEND.toLowerCase());
    expect(mainButton(sendCopy.button.connect)).toBeEnabled();
  });

  it("waits for the wallet to come back after a reload instead of asking to connect", () => {
    state.wallet = { status: "loading" };
    renderCard();
    typeAmount("10");
    typeTo(FRIEND.toLowerCase());
    expect(screen.queryByRole("button", { name: sendCopy.button.connect })).not.toBeInTheDocument();
    expect(mainButton(sharedCopy.wallet.checking)).toBeDisabled();
  });

  it("asks for the wallet address before the amount", () => {
    renderCard();
    const to = screen.getByLabelText(sendCopy.toField);
    const amount = screen.getByLabelText(sendCopy.amountField);
    expect(to.compareDocumentPosition(amount) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows who sees the amount: you and them, hidden from everyone else", () => {
    state.wallet = { status: "connected", address: ME };
    renderCard();
    const who = screen.getByRole("complementary", { name: sendCopy.whoTitle });
    expect(who).toHaveTextContent(sendCopy.whoThem);
    expect(screen.getByRole("button", { name: sendCopy.whoAbout })).toBeInTheDocument();
    expect(who).toHaveTextContent(sendCopy.balance("0", "USDT"));
    typeAmount("10");
    typeTo(FRIEND);
    expect(who).toHaveTextContent("0x8B42…57f2");
    expect(who).toHaveTextContent(sendCopy.whoEveryone);
    expect(who).toHaveTextContent(sendCopy.balance("10", "USDT"));
  });

  it("asks to switch network on the wrong chain", () => {
    state.wallet = { status: "wrong-network", address: ME };
    renderCard();
    typeAmount("10");
    typeTo(FRIEND);
    fireEvent.click(mainButton(sendCopy.button.switchNetwork));
    expect(state.switchNetwork).toHaveBeenCalled();
  });

  it("refuses sending to your own wallet", () => {
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 50_000_000n };
    renderCard();
    typeAmount("10");
    typeTo(ME.toLowerCase());
    expect(mainButton(sendCopy.button.self)).toBeDisabled();
  });

  it("asks to reveal a hidden balance before sending", () => {
    state.wallet = { status: "connected", address: ME };
    const reveal = vi.fn();
    state.hidden = { status: "sealed", reveal, revealing: false };
    renderCard();
    typeAmount("10");
    typeTo(FRIEND);
    fireEvent.click(mainButton(sendCopy.button.reveal));
    expect(reveal).toHaveBeenCalled();
  });

  it("sends a revealed balance with Max and refuses more than you hold", () => {
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 50_000_000n };
    renderCard();
    expect(screen.getByText(sendCopy.balance("50", "USDT"))).toBeInTheDocument();
    typeTo(` ${FRIEND.toLowerCase()} `);
    typeAmount("60");
    expect(mainButton(sendCopy.button.notEnough("USDT"))).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: sendCopy.max }));
    fireEvent.click(mainButton(sendCopy.button.send("USDT")));
    expect(state.start).toHaveBeenCalledWith({ token: usdt, amount: 50_000_000n, to: FRIEND });
  });

  it("sends you to the faucet when you hold none", () => {
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 0n };
    renderCard();
    expect(screen.getByRole("link", { name: sendCopy.button.getTokens("USDT") })).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("sends a BNB Chain token you hold none of to the BNB Chain faucet", () => {
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 0n };
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: sendCopy.pickToken }));
    fireEvent.click(screen.getByRole("radio", { name: sharedCopy.tabs["bnb-chain"] }));
    const bnbChain = screen.getByRole("region", { name: sharedCopy.pools["bnb-chain"] });
    fireEvent.click(within(bnbChain).getByRole("button", { name: /BNB Chain DAI/ }));
    expect(screen.getByRole("link", { name: sendCopy.button.getTokens("DAI") })).toHaveAttribute(
      "href",
      OFFICIAL_FAUCET_URL
    );
  });

  it("offers a retry when the balance didn't load", () => {
    state.wallet = { status: "connected", address: ME };
    const retry = vi.fn();
    state.hidden = { status: "failed", retry };
    renderCard();
    typeAmount("10");
    typeTo(FRIEND);
    fireEvent.click(mainButton(sendCopy.button.balanceFailed));
    expect(retry).toHaveBeenCalled();
  });

  it("clears the form and confirms in a toast when it lands", () => {
    state.wallet = { status: "connected", address: ME };
    state.hidden = { status: "revealed", amount: 50_000_000n };
    renderCard();
    typeAmount("10");
    typeTo(FRIEND);
    act(() =>
      state.done?.({
        token: usdt,
        amount: 10_000_000n,
        to: FRIEND,
        receipt: `0x${"ab".repeat(32)}`,
      })
    );
    expect(screen.getByLabelText(sendCopy.amountField)).toHaveValue("");
    expect(screen.getByLabelText(sendCopy.toField)).toHaveValue("");
    expect(state.success).toHaveBeenCalledWith(sendCopy.sent("10", "USDT"), { id: "send" });
  });
});
