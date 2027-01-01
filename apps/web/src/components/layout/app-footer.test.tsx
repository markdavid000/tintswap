import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { AppFooter } from "./app-footer";
import { footerCopy } from "./copy";

describe("AppFooter", () => {
  it("links to the explainer, the developer page and the repository", () => {
    render(<AppFooter />);
    const nav = screen.getByRole("navigation", { name: footerCopy.label });
    expect(within(nav).getByRole("link", { name: footerCopy.howItWorks })).toHaveAttribute(
      "href",
      "/how-it-works"
    );
    expect(within(nav).getByRole("link", { name: footerCopy.developers })).toHaveAttribute(
      "href",
      "/developers"
    );
    expect(within(nav).getByRole("link", { name: footerCopy.start })).toHaveAttribute(
      "href",
      "/start"
    );
    const github = within(nav).getByRole("link", { name: footerCopy.github });
    expect(github).toHaveAttribute("href", siteConfig.repoUrl);
    expect(github).toHaveAttribute("target", "_blank");
    expect(github).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("carries the test network notice", () => {
    render(<AppFooter />);
    expect(screen.getByText(footerCopy.testnet)).toBeInTheDocument();
  });
});
