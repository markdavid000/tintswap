import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { layoutCopy } from "./copy";
import { SideMenu } from "./side-menu";

const state = vi.hoisted(() => ({ pathname: "/swap" }));

vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));

function openMenu() {
  const button = screen.getByRole("button", { name: layoutCopy.openMenu });
  button.focus();
  fireEvent.click(button);
  return screen.getByRole("dialog");
}

describe("SideMenu", () => {
  beforeEach(() => {
    state.pathname = "/swap";
  });

  it("stays closed until the menu button is pressed", () => {
    render(<SideMenu />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: layoutCopy.openMenu })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });

  it("lists every area, grouped, with the right links", () => {
    render(<SideMenu />);
    const menu = openMenu();
    expect(within(menu).getByRole("navigation", { name: layoutCopy.nav })).toBeInTheDocument();
    const groups: [string, [string, string][]][] = [
      [
        layoutCopy.tradeMenu.label,
        [
          [layoutCopy.tradeMenu.swap, "/swap"],
          [layoutCopy.tradeMenu.limit, "/limit"],
          [layoutCopy.tradeMenu.scheduled, "/scheduled"],
        ],
      ],
      [
        layoutCopy.portfolioMenu.label,
        [
          [layoutCopy.portfolioMenu.overview, "/portfolio/overview"],
          [layoutCopy.portfolioMenu.tokens, "/portfolio/tokens"],
          [layoutCopy.portfolioMenu.activity, "/portfolio/activity"],
        ],
      ],
      [
        layoutCopy.privacyMenu.label,
        [
          [layoutCopy.privacyMenu.whatOthersSee, "/privacy"],
          [layoutCopy.privacyMenu.sharing, "/sharing"],
          [layoutCopy.privacyMenu.proofs, "/proofs"],
        ],
      ],
    ];
    for (const [label, links] of groups) {
      const list = within(menu).getByRole("list", { name: label });
      expect(
        within(list)
          .getAllByRole("link")
          .map((link) => [link.textContent, link.getAttribute("href")])
      ).toEqual(links);
    }
    for (const [name, href] of [
      [layoutCopy.shield, "/shield"],
      [layoutCopy.send, "/send"],
      [layoutCopy.developers, "/developers"],
      [layoutCopy.faucet, "/faucet"],
      [layoutCopy.howItWorks, "/how-it-works"],
      [layoutCopy.start, "/start"],
    ]) {
      expect(within(menu).getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });

  it("marks the page you are on", () => {
    state.pathname = "/portfolio/tokens";
    render(<SideMenu />);
    const menu = openMenu();
    expect(
      within(menu).getByRole("link", { name: layoutCopy.portfolioMenu.tokens })
    ).toHaveAttribute("aria-current", "page");
    expect(within(menu).getByRole("link", { name: layoutCopy.tradeMenu.swap })).not.toHaveAttribute(
      "aria-current"
    );
  });

  it("closes with the close button", () => {
    render(<SideMenu />);
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.closeMenu }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes with Escape and gives focus back to the menu button", async () => {
    render(<SideMenu />);
    const menu = openMenu();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: layoutCopy.openMenu })).toHaveFocus()
    );
  });

  it("closes when a link is chosen", () => {
    render(<SideMenu />);
    const menu = openMenu();
    const link = within(menu).getByRole("link", { name: layoutCopy.shield });
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("moves focus into the menu when it opens", () => {
    render(<SideMenu />);
    const menu = openMenu();
    expect(menu).toContainElement(document.activeElement as HTMLElement);
  });
});
