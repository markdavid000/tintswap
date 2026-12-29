import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { faucetCopy } from "../copy";
import type { FaucetButton, FaucetRow } from "../hooks/use-faucet";
import type { FeeTopUp } from "../lib/faucet";
import { FaucetCard } from "./faucet-card";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Faucet tokens are missing.");

const state = vi.hoisted(() => ({
  button: { kind: "connect" } as FaucetButton,
  rows: [] as FaucetRow[],
  fee: "hidden" as FeeTopUp | "loading",
  mode: "hidden" as "hidden" | "visible",
  claiming: false,
  press: vi.fn(),
  claimOne: vi.fn(),
  topUp: vi.fn(),
  setMode: vi.fn(),
}));

vi.mock("../hooks/use-faucet", () => ({
  useFaucet: () => ({
    wallet: { wallets: [], connecting: false, connect: vi.fn() },
    connectOpen: false,
    setConnectOpen: vi.fn(),
    mode: state.mode,
    setMode: state.setMode,
    rows: state.rows,
    button: state.button,
    claiming: state.claiming,
    claimLabel: faucetCopy.claiming,
    press: state.press,
    claimOne: state.claimOne,
    fee: state.fee,
    feeAmount: 5_000_000_000_000_000n,
    toppingUp: false,
    topUp: state.topUp,
  }),
}));

describe("FaucetCard", () => {
  beforeEach(() => {
    state.button = { kind: "connect" };
    state.fee = "hidden";
    state.mode = "hidden";
    state.claiming = false;
    state.rows = [
      { token: usdt, drop: 1_000_000_000n, state: { kind: "ready" }, busy: false },
      {
        token: btc,
        drop: 5_000_000n,
        state: { kind: "waiting", seconds: 5n * 3_600n + 720n },
        busy: false,
      },
    ];
    state.press.mockReset();
    state.claimOne.mockReset();
  });

  it("shows each token's drop, and claim or the time until it is ready", () => {
    render(<FaucetCard />);
    const list = screen.getByRole("list", { name: faucetCopy.tokens });
    expect(within(list).getByText(faucetCopy.amount("1,000", "ctUSDT"))).toBeInTheDocument();
    expect(within(list).getByText(faucetCopy.amount("0.05", "ctBTC"))).toBeInTheDocument();
    expect(within(list).getByText(faucetCopy.readyIn(5, 12))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: faucetCopy.claimToken(usdt.name) }));
    expect(state.claimOne).toHaveBeenCalledWith(usdt);
  });

  it("turns the main button into connect, claim all, and all claimed", () => {
    const { rerender } = render(<FaucetCard />);
    fireEvent.click(screen.getByRole("button", { name: faucetCopy.button.connect }));
    expect(state.press).toHaveBeenCalledOnce();
    state.button = { kind: "claim-all", count: 13 };
    rerender(<FaucetCard />);
    expect(screen.getByRole("button", { name: faucetCopy.button.claimAll(13) })).toBeEnabled();
    state.button = { kind: "all-claimed" };
    rerender(<FaucetCard />);
    expect(screen.getByRole("button", { name: faucetCopy.button.allClaimed })).toBeDisabled();
  });

  it("locks every claim while one is going through", () => {
    state.button = { kind: "claim-all", count: 1 };
    state.claiming = true;
    render(<FaucetCard />);
    expect(screen.getByRole("button", { name: faucetCopy.claiming })).toBeDisabled();
    expect(screen.getByRole("button", { name: faucetCopy.claimToken(usdt.name) })).toBeDisabled();
  });

  it("offers the fee top-up, or points to the official faucet when it cannot help", () => {
    state.fee = "offer";
    const { rerender } = render(<FaucetCard />);
    fireEvent.click(screen.getByRole("button", { name: faucetCopy.fee.offerButton("0.005") }));
    expect(state.topUp).toHaveBeenCalledOnce();
    state.fee = "unavailable";
    rerender(<FaucetCard />);
    expect(screen.getByText(faucetCopy.fee.unavailableBody)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: faucetCopy.fee.official })).toHaveAttribute(
      "href",
      "https://www.bnbchain.org/en/testnet-faucet"
    );
    state.fee = "needs-bnb";
    rerender(<FaucetCard />);
    expect(screen.getByText(faucetCopy.fee.needsBody)).toBeInTheDocument();
  });

  it("shows the visible token names once Visible is chosen", () => {
    state.mode = "visible";
    render(<FaucetCard />);
    expect(screen.getByText(faucetCopy.amount("1,000", "tUSDT"))).toBeInTheDocument();
    expect(screen.getByText(faucetCopy.visibleHelp)).toBeInTheDocument();
  });

  it("explains what hidden means", () => {
    render(<FaucetCard />);
    expect(screen.getByText(faucetCopy.hiddenHelp)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: faucetCopy.visible }));
    expect(state.setMode).toHaveBeenCalledWith("visible");
  });
});
