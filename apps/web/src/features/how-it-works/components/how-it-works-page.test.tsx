import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { howItWorksCopy } from "../copy";
import { HowItWorksPage } from "./how-it-works-page";

describe("HowItWorksPage", () => {
  it("explains the whole idea in four short steps, in order", () => {
    render(<HowItWorksPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: howItWorksCopy.title })
    ).toBeInTheDocument();
    const steps = screen.getByRole("list", { name: howItWorksCopy.stepsLabel });
    const items = within(steps).getAllByRole("listitem");
    expect(items.map((item) => within(item).getByRole("heading").textContent)).toEqual([
      "Get tokens",
      "Shield",
      "Swap or send privately",
      "Unshield",
    ]);
    for (const step of howItWorksCopy.steps) {
      expect(step.body.length).toBeLessThanOrEqual(90);
      expect(screen.getByText(step.body)).toBeInTheDocument();
    }
  });

  it("contrasts what you see with what everyone else sees", () => {
    render(<HowItWorksPage />);
    const views = screen.getByRole("region", { name: howItWorksCopy.compare.title });
    expect(within(views).getByText(howItWorksCopy.compare.youValue)).toBeInTheDocument();
    expect(within(views).getByText(howItWorksCopy.compare.everyoneValue)).toBeInTheDocument();
  });

  it("shows who can see each piece of information with eyes", () => {
    render(<HowItWorksPage />);
    const table = screen.getByRole("table", { name: howItWorksCopy.matrix.caption });
    expect(within(table).getAllByRole("row")).toHaveLength(howItWorksCopy.matrix.rows.length + 1);
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent)
    ).toEqual(["Information", "You", "Recipient", "Everyone"]);
    const balance = within(table).getByRole("row", { name: /Your balance/ });
    expect(within(balance).getAllByText(howItWorksCopy.matrix.sees)).toHaveLength(1);
    expect(within(balance).getAllByText(howItWorksCopy.matrix.hidden)).toHaveLength(2);
    const send = within(table).getByRole("row", { name: /Amount you send/ });
    expect(within(send).getAllByText(howItWorksCopy.matrix.sees)).toHaveLength(2);
    const shield = within(table).getByRole("row", { name: /Shield and unshield/ });
    expect(within(shield).queryByText(howItWorksCopy.matrix.hidden)).not.toBeInTheDocument();
  });

  it("never lets the recipient see less than everyone else", () => {
    for (const row of howItWorksCopy.matrix.rows) {
      expect(row.you).toBe(true);
      if (row.everyone) expect(row.recipient).toBe(true);
    }
  });

  it("keeps the details and honest limits behind closed Learn more sections", () => {
    const { container } = render(<HowItWorksPage />);
    const details = Array.from(container.querySelectorAll("details"));
    expect(details).toHaveLength(Object.keys(howItWorksCopy.learnMore.topics).length);
    expect(details.every((topic) => !topic.open)).toBe(true);
    const limits = screen.getByText(howItWorksCopy.learnMore.topics.limits.title);
    fireEvent.click(limits);
    for (const limit of howItWorksCopy.limits.items) {
      expect(screen.getByRole("heading", { name: limit.title })).toBeInTheDocument();
    }
    for (const flow of howItWorksCopy.flows) {
      expect(screen.getByRole("heading", { level: 4, name: flow.title })).toBeInTheDocument();
    }
    expect(screen.getByRole("img", { name: howItWorksCopy.swapDiagram.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: howItWorksCopy.developersLink })).toHaveAttribute(
      "href",
      "/developers"
    );
  });
});
