import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { howItWorksCopy } from "../copy";
import { HowItWorksPage } from "./how-it-works-page";

describe("HowItWorksPage", () => {
  it("links each section from the contents and renders it", () => {
    render(<HowItWorksPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: howItWorksCopy.title })
    ).toBeInTheDocument();
    const contents = screen.getByRole("navigation", { name: howItWorksCopy.contents });
    for (const [key, label] of Object.entries(howItWorksCopy.sections)) {
      expect(within(contents).getByRole("link", { name: label })).toHaveAttribute(
        "href",
        `#${key}`
      );
      expect(screen.getByRole("heading", { level: 2, name: label })).toBeInTheDocument();
    }
  });

  it("walks through every flow in order", () => {
    render(<HowItWorksPage />);
    const titles = howItWorksCopy.flows.map((flow) => flow.title);
    expect(titles).toEqual(["Get free tokens", "Shield", "Swap", "Send", "Unshield"]);
    for (const flow of howItWorksCopy.flows) {
      expect(screen.getByRole("heading", { level: 3, name: flow.title })).toBeInTheDocument();
      expect(screen.getByText(flow.seen)).toBeInTheDocument();
    }
  });

  it("shows who can see each piece of information", () => {
    render(<HowItWorksPage />);
    const table = screen.getByRole("table", { name: howItWorksCopy.table.caption });
    const direction = within(table).getByRole("row", { name: /Swap direction/ });
    expect(within(direction).getAllByText(howItWorksCopy.table.yes)).toHaveLength(1);
    expect(within(direction).getAllByText(howItWorksCopy.table.no)).toHaveLength(2);
    const pair = within(table).getByRole("row", { name: /Pair of tokens/ });
    expect(within(pair).getAllByText(howItWorksCopy.table.yes)).toHaveLength(2);
    expect(within(table).getAllByRole("row")).toHaveLength(howItWorksCopy.table.rows.length + 1);
  });

  it("names what stays public and draws the diagrams", () => {
    render(<HowItWorksPage />);
    for (const limit of howItWorksCopy.limits.items) {
      expect(screen.getByRole("heading", { name: limit.title })).toBeInTheDocument();
    }
    expect(screen.getByRole("img", { name: howItWorksCopy.diagram.title })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: howItWorksCopy.swapDiagram.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: howItWorksCopy.developersLink })).toHaveAttribute(
      "href",
      "/developers"
    );
  });
});
