import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { faucetCopy } from "../copy";
import type { FaucetBar, FaucetRow } from "../hooks/use-faucet";
import type { FeeTopUp } from "../lib/faucet";
import { Faucet } from "./faucet";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Faucet tokens are missing.");

const state = vi.hoisted(() => ({
  bar: null as FaucetBar | null,
  rows: [] as FaucetRow[],
  fee: "hidden" as FeeTopUp | "loading",
  mode: "hidden" as "hidden" | "visible",
  readyCount: 1,
  loading: false,
  claiming: false,
  press: vi.fn(),
  toggle: vi.fn(),
  selectReady: vi.fn(),
  clearSelection: vi.fn(),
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
    loading: state.loading,
    readyCount: state.readyCount,
    bar: state.bar,
    toggle: state.toggle,
    selectReady: state.selectReady,
    clearSelection: state.clearSelection,
    claiming: state.claiming,
    claimLabel: faucetCopy.claiming,
    press: state.press,
    fee: state.fee,
    feeAmount: 5_000_000_000_000_000n,
    toppingUp: false,
    topUp: state.topUp,
  }),
}));

describe("Faucet", () => {
  beforeEach(() => {
    state.bar = null;
    state.fee = "hidden";
    state.mode = "hidden";
    state.readyCount = 1;
    state.loading = false;
    state.claiming = false;
    state.rows = [
      { token: usdt, drop: 1_000_000_000n, state: { kind: "ready" }, selected: false },
      {
        token: btc,
        drop: 5_000_000n,
        state: { kind: "waiting", seconds: 5n * 3_600n + 720n },
        selected: false,
      },
    ];
    for (const fn of [state.press, state.toggle, state.selectReady, state.clearSelection]) {
      fn.mockReset();
    }
  });

  it("shows each token as its own card with its daily amount, and the wait for one refilling", () => {
    render(<Faucet />);
    const list = screen.getByRole("list", { name: faucetCopy.tokens });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText(faucetCopy.perDay("1,000", "ctUSDT"))).toBeInTheDocument();
    expect(within(list).getByText(faucetCopy.perDay("0.05", "ctBTC"))).toBeInTheDocument();
    expect(within(list).getByText(faucetCopy.readyIn(5, 12))).toBeInTheDocument();
  });

  it("selects a ready token by clicking its card, and shows which are selected", () => {
    const { rerender } = render(<Faucet />);
    const card = screen.getByRole("checkbox", { name: faucetCopy.pick(usdt.name) });
    expect(card).not.toBeChecked();
    fireEvent.click(card);
    expect(state.toggle).toHaveBeenCalledWith(usdt);
    expect(screen.getByRole("checkbox", { name: faucetCopy.pick(btc.name) })).toBeDisabled();
    state.rows = state.rows.map((row) =>
      row.token.key === "USDT" ? { ...row, selected: true } : row
    );
    rerender(<Faucet />);
    expect(screen.getByRole("checkbox", { name: faucetCopy.pick(usdt.name) })).toBeChecked();
  });

  it("selects every ready token at once, or says when all are claimed", () => {
    const { rerender } = render(<Faucet />);
    fireEvent.click(screen.getByRole("button", { name: faucetCopy.selectAll(1) }));
    expect(state.selectReady).toHaveBeenCalledOnce();
    state.readyCount = 0;
    rerender(<Faucet />);
    expect(screen.getByText(faucetCopy.allClaimed)).toBeInTheDocument();
  });

  it("shows the claim bar only with a selection, as connect, switch or claim", () => {
    const { rerender } = render(<Faucet />);
    expect(screen.queryByRole("region", { name: faucetCopy.selection })).toBeNull();
    state.bar = { kind: "connect", count: 2 };
    rerender(<Faucet />);
    const bar = screen.getByRole("region", { name: faucetCopy.selection });
    expect(within(bar).getByText(faucetCopy.selected(2))).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole("button", { name: faucetCopy.bar.connect }));
    expect(state.press).toHaveBeenCalledOnce();
    fireEvent.click(within(bar).getByRole("button", { name: faucetCopy.clear }));
    expect(state.clearSelection).toHaveBeenCalledOnce();
    state.bar = { kind: "switch", count: 2 };
    rerender(<Faucet />);
    expect(screen.getByRole("button", { name: faucetCopy.bar.switchNetwork })).toBeEnabled();
    state.bar = { kind: "claim", count: 2 };
    rerender(<Faucet />);
    expect(screen.getByRole("button", { name: faucetCopy.bar.claim(2) })).toBeEnabled();
  });

  it("locks the cards and the bar while a claim is going through", () => {
    state.bar = { kind: "claim", count: 1 };
    state.claiming = true;
    render(<Faucet />);
    expect(screen.getByRole("button", { name: faucetCopy.claiming })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: faucetCopy.pick(usdt.name) })).toBeDisabled();
  });

  it("offers the fee top-up, or points to the official faucet when it cannot help", () => {
    state.fee = "offer";
    const { rerender } = render(<Faucet />);
    fireEvent.click(screen.getByRole("button", { name: faucetCopy.fee.offerButton("0.005") }));
    expect(state.topUp).toHaveBeenCalledOnce();
    state.fee = "unavailable";
    rerender(<Faucet />);
    expect(screen.getByText(faucetCopy.fee.unavailableBody)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: faucetCopy.fee.official })).toHaveAttribute(
      "href",
      "https://www.bnbchain.org/en/testnet-faucet"
    );
    state.fee = "needs-bnb";
    rerender(<Faucet />);
    expect(screen.getByText(faucetCopy.fee.needsBody)).toBeInTheDocument();
  });

  it("switches the names to the visible tokens once Visible is chosen", () => {
    render(<Faucet />);
    expect(screen.queryByText(faucetCopy.hiddenHelp)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: faucetCopy.visible }));
    expect(state.setMode).toHaveBeenCalledWith("visible");
  });

  it("shows visible names and keeps the help behind the info button in Visible mode", async () => {
    state.mode = "visible";
    render(<Faucet />);
    expect(screen.getByText(faucetCopy.perDay("1,000", "tUSDT"))).toBeInTheDocument();
    expect(screen.queryByText(faucetCopy.visibleHelp)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: faucetCopy.modeAbout }));
    expect(await screen.findByText(faucetCopy.visibleHelp)).toBeInTheDocument();
  });
});
