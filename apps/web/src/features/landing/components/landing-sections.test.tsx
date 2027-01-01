import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { appTokens } from "@/config/tokens";
import { landingCopy } from "../copy";
import { LandingSections } from "./landing-sections";

const GLOBALS_CSS = resolve(process.cwd(), "src/app/globals.css");

function utility(css: string, name: string) {
  const start = css.indexOf(`@utility ${name} {`);
  return css.slice(start, css.indexOf("\n}\n", start));
}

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

  it("lays the privacy tools out as a bento grid where every card has a picture and opens its page", () => {
    render(<LandingSections />);
    const features = screen.getByRole("region", { name: landingCopy.features.title });
    const grid = within(features).getByRole("list");
    expect(grid).toHaveAttribute("data-bento");
    const cards = within(grid).getAllByRole("listitem");
    expect(cards).toHaveLength(landingCopy.features.items.length);
    expect(cards.filter((card) => card.className.includes("col-span-2")).length).toBeGreaterThan(0);
    expect(cards.filter((card) => !card.className.includes("col-span-2")).length).toBeGreaterThan(
      0
    );
    for (const item of landingCopy.features.items) {
      const link = within(features).getByRole("link", { name: new RegExp(item.title) });
      expect(link).toHaveAttribute("href", item.href);
      expect(within(link).getAllByRole("img", { name: item.image })).toHaveLength(2);
    }
  });

  it("shows the swap in your view and hides what others cannot see when the view switches", () => {
    render(<LandingSections />);
    const section = screen.getByRole("region", { name: landingCopy.whoSees.title });
    const copy = landingCopy.whoSees;
    const you = within(section).getByRole("radio", { name: copy.views.you });
    const everyone = within(section).getByRole("radio", { name: copy.views.everyone });
    expect(you).toHaveAttribute("aria-checked", "true");
    expect(within(section).getByText(copy.soldValue)).toBeInTheDocument();
    expect(within(section).getByText(copy.gotValue)).toBeInTheDocument();
    expect(within(section).getByText(copy.youNote)).toBeInTheDocument();

    fireEvent.click(everyone);

    expect(everyone).toHaveAttribute("aria-checked", "true");
    expect(within(section).queryByText(copy.soldValue)).not.toBeInTheDocument();
    expect(within(section).queryByText(copy.gotValue)).not.toBeInTheDocument();
    expect(within(section).queryByText(copy.directionValue)).not.toBeInTheDocument();
    expect(within(section).getByText(copy.whenValue)).toBeInTheDocument();
    expect(within(section).getByText(copy.statusValue)).toBeInTheDocument();
    expect(within(section).getByText(copy.everyoneNote)).toBeInTheDocument();

    fireEvent.click(you);

    expect(within(section).getByText(copy.soldValue)).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: copy.cta })).toHaveAttribute(
      "href",
      "/how-it-works"
    );
  });

  it("shows both networks with their logos and the number of tokens you can hide", () => {
    render(<LandingSections />);
    const builtOn = screen.getByRole("region", { name: landingCopy.builtOn.title });
    const zama = within(builtOn).getByRole("article", { name: landingCopy.builtOn.zama.name });
    expect(within(zama).getAllByRole("img", { name: landingCopy.builtOn.zama.name })).toHaveLength(
      2
    );
    expect(within(zama).getByText(landingCopy.builtOn.zama.line)).toBeInTheDocument();
    const bnb = within(builtOn).getByRole("article", { name: landingCopy.builtOn.bnb.name });
    expect(within(bnb).getByText(landingCopy.builtOn.bnb.line)).toBeInTheDocument();
    expect(within(builtOn).getByText(String(appTokens.length))).toBeInTheDocument();
    expect(within(builtOn).getByText(landingCopy.builtOn.tokensLabel)).toBeInTheDocument();
    expect(within(builtOn).getByRole("link", { name: landingCopy.builtOn.cta })).toHaveAttribute(
      "href",
      "/developers"
    );
  });

  it("gives every section a big call to action and walks through the first steps", () => {
    render(<LandingSections />);
    const ctas = [
      screen.getByRole("link", { name: landingCopy.hiddenSwaps.cta }),
      screen.getByRole("link", { name: landingCopy.whoSees.cta }),
      screen.getByRole("link", { name: landingCopy.builtOn.cta }),
      screen.getByRole("link", { name: landingCopy.closing.swap }),
    ];
    for (const cta of ctas) {
      expect(cta).toHaveClass("h-16", "bg-accent", "text-accent-foreground");
      expect(cta.querySelector("svg")).not.toBeNull();
    }
    expect(ctas[0]).toHaveAttribute("href", "/swap");
    const closing = screen.getByRole("region", { name: landingCopy.closing.title });
    expect(within(closing).getByRole("link", { name: landingCopy.closing.faucet })).toHaveAttribute(
      "href",
      "/faucet"
    );
    const steps = within(within(closing).getByRole("list")).getAllByRole("link");
    expect(steps.map((step) => step.getAttribute("href"))).toEqual(
      landingCopy.closing.steps.map((step) => step.href)
    );
  });

  it("describes every illustration in words", () => {
    const { container } = render(<LandingSections />);
    const pictures = [...container.querySelectorAll("img[src*='landing']")];
    expect(pictures).toHaveLength((landingCopy.features.items.length + 2) * 2);
    for (const picture of pictures) {
      expect(picture.getAttribute("alt")).not.toBe("");
    }
  });

  it("fades the large pictures and the gradient into the page instead of boxing them", () => {
    render(<LandingSections />);
    const pictures = screen.getAllByRole("img", { name: landingCopy.hiddenSwaps.image });
    expect(pictures.map((picture) => picture.getAttribute("src"))).toEqual([
      expect.stringContaining("hidden-swaps.webp"),
      expect.stringContaining("hidden-swaps-dark.webp"),
    ]);
    for (const picture of pictures) {
      expect(picture.parentElement).toHaveClass("feather");
      expect(picture.parentElement?.className).not.toMatch(/rounded/);
    }
    const closing = screen.getAllByRole("img", { name: landingCopy.closing.image });
    expect(closing).toHaveLength(2);
    expect(closing[0]).toHaveClass("dark:hidden");
    expect(closing[1]).toHaveClass("dark:block");
    expect(closing[0]?.parentElement).toHaveClass("feather", "lg:feather-left");
    const whoSees = screen.getByRole("region", { name: landingCopy.whoSees.title });
    expect(whoSees.className).not.toMatch(/rounded|bg-surface/);
    expect(whoSees.querySelector(".feather")).not.toBeNull();
    const closingSection = screen.getByRole("region", { name: landingCopy.closing.title });
    expect(closingSection.className).not.toMatch(/rounded|bg-surface/);
  });

  it("gives the floating cards depth that follows the pointer", () => {
    const { container } = render(<LandingSections />);
    expect(container.querySelectorAll("[data-tilt-scene] .tilt-3d.shadow-depth")).toHaveLength(3);
  });

  it("moves only when motion is welcome", () => {
    const { container } = render(<LandingSections />);
    expect(container.querySelectorAll(".reveal").length).toBeGreaterThanOrEqual(5);
    expect(container.querySelectorAll(".parallax").length).toBeGreaterThanOrEqual(2);
    const css = readFileSync(GLOBALS_CSS, "utf8");
    expect(utility(css, "tilt-3d")).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*transform: none;/
    );
    for (const name of [
      "reveal",
      "parallax",
      "animate-float-soft",
      "animate-gradient-drift",
      "animate-marquee",
      "animate-dash-flow",
      "animate-travel",
      "count-up",
      "scroll-cue",
    ]) {
      const rule = utility(css, name);
      const motion = rule.indexOf("@media (prefers-reduced-motion: no-preference)");
      expect(motion, name).toBeGreaterThan(0);
      expect(rule.indexOf("animation:"), name).toBeGreaterThan(motion);
    }
  });
});
