import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { landingCopy } from "../copy";
import { HomeHero } from "./home-hero";

const scrollIntoView = vi.fn();

function preferReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: reduced && query.includes("reduce") }))
  );
}

function renderHero() {
  render(
    <>
      <HomeHero trade={null} />
      <section id="hidden-swaps" />
    </>
  );
  return screen.getByRole("link", { name: landingCopy.scrollCue });
}

describe("HomeHero scroll cue", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    scrollIntoView.mockReset();
    vi.unstubAllGlobals();
  });

  it("points to the first section under the hero", () => {
    preferReducedMotion(false);
    expect(renderHero()).toHaveAttribute("href", "#hidden-swaps");
  });

  it("glides to the first section when pressed", () => {
    preferReducedMotion(false);
    fireEvent.click(renderHero());
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it("jumps straight there when reduced motion is on", () => {
    preferReducedMotion(true);
    fireEvent.click(renderHero());
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
  });

  it("leaves the network notice to the footer", () => {
    preferReducedMotion(false);
    renderHero();
    expect(screen.queryByText(/not audited/)).not.toBeInTheDocument();
  });
});
