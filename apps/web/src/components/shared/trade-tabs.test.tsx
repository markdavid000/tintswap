import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sharedCopy } from "./copy";
import { TradeTabs } from "./trade-tabs";

describe("TradeTabs", () => {
  it("links swap, limit and scheduled and marks the current one", () => {
    render(<TradeTabs active="scheduled" />);
    const tabs = screen.getByRole("navigation", { name: sharedCopy.tradeTabs.label });
    expect(tabs).toBeInTheDocument();
    expect(screen.getByRole("link", { name: sharedCopy.tradeTabs.swap })).toHaveAttribute(
      "href",
      "/swap"
    );
    expect(screen.getByRole("link", { name: sharedCopy.tradeTabs.limit })).toHaveAttribute(
      "href",
      "/limit"
    );
    const scheduled = screen.getByRole("link", { name: sharedCopy.tradeTabs.scheduled });
    expect(scheduled).toHaveAttribute("href", "/scheduled");
    expect(scheduled).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: sharedCopy.tradeTabs.swap })).not.toHaveAttribute(
      "aria-current"
    );
  });
});
