import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletState } from "@/hooks/use-wallet";
import { layoutCopy, portfolioFrameCopy } from "./copy";
import { PortfolioFrame } from "./portfolio-frame";

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";

const state = vi.hoisted(() => ({
  pathname: "/portfolio",
  wallet: { status: "connected" } as WalletState,
  switchNetwork: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));
vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [{ id: "injected", name: "Browser wallet", icon: null }],
    connecting: false,
    connect: vi.fn(),
    switching: false,
    switchNetwork: state.switchNetwork,
  }),
}));

function renderFrame() {
  return render(
    <PortfolioFrame>
      <p>inside</p>
    </PortfolioFrame>
  );
}

function tab(name: string) {
  const tabs = within(screen.getByRole("navigation", { name: portfolioFrameCopy.tabs }));
  return tabs.getByRole("link", { name });
}

describe("PortfolioFrame", () => {
  beforeEach(() => {
    state.pathname = "/portfolio";
    state.wallet = { status: "connected", address: ME };
    state.switchNetwork = vi.fn();
  });

  it("shows the wallet and the section tabs with their pages", () => {
    renderFrame();
    expect(screen.getByRole("heading", { name: portfolioFrameCopy.title })).toBeInTheDocument();
    expect(screen.getByLabelText(portfolioFrameCopy.wallet)).toHaveTextContent("0x300F…Ac77");
    expect(tab(layoutCopy.portfolioMenu.overview)).toHaveAttribute("href", "/portfolio/overview");
    expect(tab(layoutCopy.portfolioMenu.tokens)).toHaveAttribute("href", "/portfolio/tokens");
    expect(tab(layoutCopy.portfolioMenu.activity)).toHaveAttribute("href", "/portfolio/activity");
    expect(screen.getByText("inside")).toBeInTheDocument();
  });

  it("marks the overview as current on the portfolio home", () => {
    renderFrame();
    expect(tab(layoutCopy.portfolioMenu.overview)).toHaveAttribute("aria-current", "page");
    expect(tab(layoutCopy.portfolioMenu.tokens)).not.toHaveAttribute("aria-current");
  });

  it.each([
    ["/portfolio/overview", layoutCopy.portfolioMenu.overview],
    ["/portfolio/tokens", layoutCopy.portfolioMenu.tokens],
    ["/portfolio/activity", layoutCopy.portfolioMenu.activity],
  ])("marks the tab for %s as current", (pathname, name) => {
    state.pathname = pathname;
    renderFrame();
    expect(tab(name)).toHaveAttribute("aria-current", "page");
    expect(tab(name)).toHaveClass("border-foreground");
  });

  it("asks for a wallet first and keeps the page closed", () => {
    state.wallet = { status: "disconnected" };
    renderFrame();
    expect(screen.getByText(portfolioFrameCopy.connectTitle)).toBeInTheDocument();
    expect(screen.queryByText("inside")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: portfolioFrameCopy.connect }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("asks to switch network on the wrong one", () => {
    state.wallet = { status: "wrong-network", address: ME };
    renderFrame();
    expect(screen.queryByText("inside")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: portfolioFrameCopy.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalledOnce();
  });

  it("holds the page while the wallet reconnects", () => {
    state.wallet = { status: "loading" };
    renderFrame();
    expect(document.querySelector("[aria-busy]")).not.toBeNull();
    expect(screen.queryByText("inside")).not.toBeInTheDocument();
  });
});
