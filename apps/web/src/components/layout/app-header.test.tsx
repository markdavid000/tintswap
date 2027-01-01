import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppHeader } from "./app-header";
import { layoutCopy } from "./copy";

vi.mock("./wallet-menu", () => ({ WalletMenu: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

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
    expect(nav.getAllByRole("link", { name: layoutCopy.developers })).toHaveLength(2);
    expect(nav.getByRole("link", { name: layoutCopy.trade })).toHaveAttribute("href", "/swap");
    expect(nav.getByRole("link", { name: layoutCopy.shield })).toHaveAttribute("href", "/shield");
    expect(nav.getByRole("link", { name: layoutCopy.send })).toHaveAttribute("href", "/send");
    expect(nav.getByRole("link", { name: layoutCopy.portfolio })).toHaveAttribute(
      "href",
      "/portfolio"
    );
    expect(nav.getByRole("link", { name: layoutCopy.privacy })).toHaveAttribute("href", "/privacy");
    for (const link of nav.getAllByRole("link", { name: layoutCopy.developers })) {
      expect(link).toHaveAttribute("href", "/developers");
    }
    for (const link of nav.getAllByRole("link", { name: layoutCopy.faucet })) {
      expect(link).toHaveAttribute("href", "/faucet");
    }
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

  it("tucks Developers and Faucet into More on narrower screens", () => {
    render(<AppHeader />);
    const nav = within(screen.getByRole("navigation", { name: layoutCopy.nav }));
    const more = nav.getByRole("button", { name: layoutCopy.more });
    expect(more.parentElement).toHaveClass("xl:hidden");
    const topDevelopers = nav
      .getAllByRole("link", { name: layoutCopy.developers })
      .filter((link) => link.closest("ul") === null);
    expect(topDevelopers).toHaveLength(1);
    expect(topDevelopers[0]).toHaveClass("max-xl:hidden");
    const list = within(screen.getByRole("list", { name: layoutCopy.moreMenu }));
    expect(
      list.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      [layoutCopy.developers, "/developers"],
      [layoutCopy.faucet, "/faucet"],
    ]);
  });

  it("shows the top bar from laptop width and a menu button below it", () => {
    render(<AppHeader />);
    expect(screen.getByRole("navigation", { name: layoutCopy.nav })).toHaveClass(
      "hidden",
      "lg:flex"
    );
    expect(screen.getByRole("button", { name: layoutCopy.openMenu })).toHaveClass("lg:hidden");
  });

  it("opens each list centered under its trigger", () => {
    render(<AppHeader />);
    for (const label of [
      layoutCopy.tradeMenu.label,
      layoutCopy.portfolioMenu.label,
      layoutCopy.privacyMenu.label,
      layoutCopy.moreMenu,
    ]) {
      const panel = screen.getByRole("list", { name: label }).parentElement;
      expect(panel).toHaveClass("left-1/2", "-translate-x-1/2", "top-full", "pt-2");
    }
  });
});
