import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletState } from "@/hooks/use-wallet";
import { GUEST_CONNECTOR_ID } from "@/lib/guest-connector";
import { startCopy } from "../copy";
import { StartPage } from "./start-page";

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  connect: vi.fn(),
  switchNetwork: vi.fn(),
}));

vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [{ id: "io.metamask", name: "MetaMask", icon: null }],
    connecting: false,
    connect: state.connect,
    switchNetwork: state.switchNetwork,
  }),
}));

function steps() {
  return within(screen.getByRole("list", { name: startCopy.stepsLabel })).getAllByRole("listitem");
}

describe("StartPage", () => {
  beforeEach(() => {
    state.wallet = { status: "disconnected" };
    state.connect.mockReset();
    state.switchNetwork.mockReset();
  });

  it("walks through four steps in order, each with one clear next action", () => {
    render(<StartPage />);
    expect(screen.getByRole("heading", { level: 1, name: startCopy.title })).toBeInTheDocument();
    expect(steps().map((step) => within(step).getByRole("heading").textContent)).toEqual([
      startCopy.wallet.title,
      startCopy.faucet.title,
      startCopy.swap.title,
      startCopy.privacy.title,
    ]);
    expect(screen.getByRole("link", { name: startCopy.faucet.action })).toHaveAttribute(
      "href",
      "/faucet"
    );
    expect(screen.getByRole("link", { name: startCopy.swap.action })).toHaveAttribute(
      "href",
      "/swap"
    );
    expect(screen.getByRole("link", { name: startCopy.privacy.action })).toHaveAttribute(
      "href",
      "/privacy"
    );
    const more = screen.getByRole("navigation", { name: startCopy.more });
    expect(within(more).getByRole("link", { name: startCopy.howItWorks })).toHaveAttribute(
      "href",
      "/how-it-works"
    );
    expect(within(more).getByRole("link", { name: startCopy.developers })).toHaveAttribute(
      "href",
      "/developers"
    );
  });

  it("starts the test account in one press, without a wallet", () => {
    render(<StartPage />);
    fireEvent.click(screen.getByRole("button", { name: startCopy.wallet.guest }));
    expect(state.connect).toHaveBeenCalledWith(GUEST_CONNECTOR_ID);
  });

  it("opens the wallet list for MetaMask and other wallets", () => {
    render(<StartPage />);
    fireEvent.click(screen.getByRole("button", { name: startCopy.wallet.connect }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "MetaMask" }));
    expect(state.connect).toHaveBeenCalledWith("io.metamask");
  });

  it("shows a quiet placeholder, never the connect buttons, while the wallet is checked", () => {
    state.wallet = { status: "loading" };
    render(<StartPage />);
    expect(screen.getByRole("status")).toHaveTextContent(startCopy.wallet.checking);
    expect(screen.queryByRole("button", { name: startCopy.wallet.guest })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: startCopy.wallet.connect })
    ).not.toBeInTheDocument();
  });

  it("marks the first step done once connected", () => {
    state.wallet = { status: "connected", address: ME };
    render(<StartPage />);
    expect(screen.getByText(startCopy.wallet.connected("0x300F…Ac77"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: startCopy.wallet.guest })).not.toBeInTheDocument();
  });

  it("asks for the right network first", () => {
    state.wallet = { status: "wrong-network", address: ME };
    render(<StartPage />);
    fireEvent.click(screen.getByRole("button", { name: startCopy.wallet.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });
});
