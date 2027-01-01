import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { landingCopy } from "../copy";
import { LandingSections } from "./landing-sections";

const GLOBALS_CSS = resolve(process.cwd(), "src/app/globals.css");

describe("LandingSections", () => {
  it("shows each section under the hero with a heading", () => {
    render(<LandingSections />);
    for (const title of [
      landingCopy.hiddenSwaps.title,
      landingCopy.features.title,
      landingCopy.whoSees.title,
      landingCopy.builtOn.title,
      landingCopy.closing.title,
    ]) {
      expect(screen.getByRole("region", { name: title })).toBeInTheDocument();
    }
  });

  it("links every feature card to its page", () => {
    render(<LandingSections />);
    const features = screen.getByRole("region", { name: landingCopy.features.title });
    const links = within(features).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/shield",
      "/send",
      "/limit",
      "/scheduled",
      "/proofs",
      "/sharing",
    ]);
    for (const item of landingCopy.features.items) {
      expect(within(features).getByRole("link", { name: new RegExp(item.title) })).toHaveAttribute(
        "href",
        item.href
      );
    }
  });

  it("shows your amount and hides it from everyone else", () => {
    render(<LandingSections />);
    const views = screen.getByRole("region", { name: landingCopy.whoSees.title });
    expect(within(views).getByText(landingCopy.whoSees.youValue)).toBeInTheDocument();
    expect(within(views).getByText(landingCopy.whoSees.everyone)).toBeInTheDocument();
    expect(within(views).getAllByText(landingCopy.whoSees.youValue)).toHaveLength(1);
    expect(within(views).getByRole("link", { name: landingCopy.whoSees.cta })).toHaveAttribute(
      "href",
      "/how-it-works"
    );
  });

  it("points to the swap, the developer page and the free tokens", () => {
    render(<LandingSections />);
    expect(screen.getByRole("link", { name: landingCopy.hiddenSwaps.cta })).toHaveAttribute(
      "href",
      "/swap"
    );
    const builtOn = screen.getByRole("region", { name: landingCopy.builtOn.title });
    for (const name of landingCopy.builtOn.names) {
      expect(within(builtOn).getByText(name)).toBeInTheDocument();
    }
    expect(within(builtOn).getByRole("link", { name: landingCopy.builtOn.cta })).toHaveAttribute(
      "href",
      "/developers"
    );
    const closing = screen.getByRole("region", { name: landingCopy.closing.title });
    expect(within(closing).getByRole("link", { name: landingCopy.closing.swap })).toHaveAttribute(
      "href",
      "/swap"
    );
    expect(within(closing).getByRole("link", { name: landingCopy.closing.faucet })).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("marks the illustrations as decorative, with a light and a dark version of each", () => {
    const { container } = render(<LandingSections />);
    const images = [...container.querySelectorAll("img")];
    expect(images).toHaveLength(8);
    for (const image of images) {
      expect(image).toHaveAttribute("alt", "");
    }
    expect(images.filter((image) => image.classList.contains("dark:hidden"))).toHaveLength(4);
    expect(images.filter((image) => image.classList.contains("dark:block"))).toHaveLength(4);
  });

  it("reveals sections on scroll only when motion is welcome", () => {
    const { container } = render(<LandingSections />);
    expect(container.querySelectorAll(".reveal").length).toBeGreaterThanOrEqual(5);
    const css = readFileSync(GLOBALS_CSS, "utf8");
    const rule = css.slice(css.indexOf("@utility reveal"));
    expect(rule).toMatch(
      /^@utility reveal \{\s*@media \(prefers-reduced-motion: no-preference\) \{\s*@supports \(animation-timeline: view\(\)\)/
    );
  });
});
