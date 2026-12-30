import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppHeader } from "./app-header";
import { layoutCopy } from "./copy";

vi.mock("./wallet-menu", () => ({ WalletMenu: () => null }));

describe("AppHeader", () => {
  it("links to trade, shield, send and the faucet, with swap under trade", () => {
    render(<AppHeader />);
    const nav = within(screen.getByRole("navigation", { name: layoutCopy.nav }));
    expect(nav.getByRole("link", { name: layoutCopy.trade })).toHaveAttribute("href", "/swap");
    expect(nav.getByRole("link", { name: layoutCopy.shield })).toHaveAttribute("href", "/shield");
    expect(nav.getByRole("link", { name: layoutCopy.send })).toHaveAttribute("href", "/send");
    expect(nav.getByRole("link", { name: layoutCopy.faucet })).toHaveAttribute("href", "/faucet");
    const menu = within(nav.getByRole("list", { name: layoutCopy.tradeMenu.label }));
    expect(menu.getByRole("link", { name: new RegExp(layoutCopy.tradeMenu.swap) })).toHaveAttribute(
      "href",
      "/swap"
    );
  });
});
