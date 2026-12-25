import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { landingCopy } from "../copy";
import { LandingHero } from "./landing-hero";

describe("LandingHero", () => {
  it("names the app, says what it does and shows the required notice", () => {
    render(<LandingHero />);
    expect(screen.getByRole("heading", { level: 1, name: landingCopy.name })).toBeInTheDocument();
    expect(screen.getByText(landingCopy.tagline)).toBeInTheDocument();
    expect(
      screen.getByText(
        "This project is not audited, endorsed or operated by Zama. Use at your own risk."
      )
    ).toBeInTheDocument();
  });
});
