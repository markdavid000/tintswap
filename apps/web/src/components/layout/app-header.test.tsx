import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppHeader } from "./app-header";
import { layoutCopy } from "./copy";

vi.mock("./wallet-menu", () => ({ WalletMenu: () => null }));

describe("AppHeader", () => {
  it("links to trade, shield, send, the faucet and privacy, with their lists", () => {
    render(<AppHeader />);
    const nav = within(screen.getByRole("navigation", { name: layoutCopy.nav }));
    expect(nav.getByRole("link", { name: layoutCopy.trade })).toHaveAttribute("href", "/swap");
    expect(nav.getByRole("link", { name: layoutCopy.shield })).toHaveAttribute("href", "/shield");
    expect(nav.getByRole("link", { name: layoutCopy.send })).toHaveAttribute("href", "/send");
    expect(nav.getByRole("link", { name: layoutCopy.faucet })).toHaveAttribute("href", "/faucet");
    const menu = within(nav.getByRole("list", { name: layoutCopy.tradeMenu.label }));
    expect(menu.getByRole("link", { name: layoutCopy.tradeMenu.swap })).toHaveAttribute(
      "href",
      "/swap"
    );
    expect(nav.getByRole("link", { name: layoutCopy.privacy })).toHaveAttribute("href", "/privacy");
    const privacy = within(nav.getByRole("list", { name: layoutCopy.privacyMenu.label }));
    expect(
      privacy.getByRole("link", { name: layoutCopy.privacyMenu.whatOthersSee })
    ).toHaveAttribute("href", "/privacy");
    expect(privacy.getByRole("link", { name: layoutCopy.privacyMenu.sharing })).toHaveAttribute(
      "href",
      "/sharing"
    );
  });

  it("opens each list centered under its trigger", () => {
    render(<AppHeader />);
    for (const label of [layoutCopy.tradeMenu.label, layoutCopy.privacyMenu.label]) {
      const panel = screen.getByRole("list", { name: label }).parentElement;
      expect(panel).toHaveClass("left-1/2", "-translate-x-1/2", "top-full", "pt-2");
    }
  });
});
