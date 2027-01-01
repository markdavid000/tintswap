import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppHeader } from "./app-header";
import { layoutCopy } from "./copy";

vi.mock("./wallet-menu", () => ({ WalletMenu: () => null }));

function topLinks() {
  const nav = screen.getByRole("navigation", { name: layoutCopy.nav });
  return [...nav.querySelectorAll(":scope > * > a, :scope > a")].map((link) => link.textContent);
}

describe("AppHeader", () => {
  it("lists the main areas in order, with Developers on top", () => {
    render(<AppHeader />);
    expect(topLinks()).toEqual([
      layoutCopy.trade,
      layoutCopy.shield,
      layoutCopy.send,
      layoutCopy.portfolio,
      layoutCopy.privacy,
      layoutCopy.developers,
      layoutCopy.faucet,
    ]);
  });

  it("links each area to its page", () => {
    render(<AppHeader />);
    const nav = within(screen.getByRole("navigation", { name: layoutCopy.nav }));
    expect(nav.getByRole("link", { name: layoutCopy.trade })).toHaveAttribute("href", "/swap");
    expect(nav.getByRole("link", { name: layoutCopy.shield })).toHaveAttribute("href", "/shield");
    expect(nav.getByRole("link", { name: layoutCopy.send })).toHaveAttribute("href", "/send");
    expect(nav.getByRole("link", { name: layoutCopy.portfolio })).toHaveAttribute(
      "href",
      "/portfolio"
    );
    expect(nav.getByRole("link", { name: layoutCopy.privacy })).toHaveAttribute("href", "/privacy");
    expect(nav.getByRole("link", { name: layoutCopy.developers })).toHaveAttribute(
      "href",
      "/developers"
    );
    expect(nav.getByRole("link", { name: layoutCopy.faucet })).toHaveAttribute("href", "/faucet");
  });

  it("offers the trade, portfolio and privacy lists", () => {
    render(<AppHeader />);
    const trade = within(screen.getByRole("list", { name: layoutCopy.tradeMenu.label }));
    expect(trade.getByRole("link", { name: layoutCopy.tradeMenu.swap })).toHaveAttribute(
      "href",
      "/swap"
    );
    const portfolio = within(screen.getByRole("list", { name: layoutCopy.portfolioMenu.label }));
    expect(
      portfolio.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      [layoutCopy.portfolioMenu.overview, "/portfolio/overview"],
      [layoutCopy.portfolioMenu.tokens, "/portfolio/tokens"],
      [layoutCopy.portfolioMenu.activity, "/portfolio/activity"],
    ]);
    const privacy = within(screen.getByRole("list", { name: layoutCopy.privacyMenu.label }));
    expect(
      privacy.getByRole("link", { name: layoutCopy.privacyMenu.whatOthersSee })
    ).toHaveAttribute("href", "/privacy");
    expect(privacy.getByRole("link", { name: layoutCopy.privacyMenu.sharing })).toHaveAttribute(
      "href",
      "/sharing"
    );
    expect(privacy.getByRole("link", { name: layoutCopy.privacyMenu.proofs })).toHaveAttribute(
      "href",
      "/proofs"
    );
  });

  it("opens each list centered under its trigger", () => {
    render(<AppHeader />);
    for (const label of [
      layoutCopy.tradeMenu.label,
      layoutCopy.portfolioMenu.label,
      layoutCopy.privacyMenu.label,
    ]) {
      const panel = screen.getByRole("list", { name: label }).parentElement;
      expect(panel).toHaveClass("left-1/2", "-translate-x-1/2", "top-full", "pt-2");
    }
  });
});
