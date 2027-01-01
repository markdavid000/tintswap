import { fireEvent, render, screen, within } from "@testing-library/react";
import { bscTestnetDeployment } from "@tintswap/contracts";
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
    render(<HowItWorksPage />);
    const topics = Object.values(howItWorksCopy.learnMore.topics).map((topic) =>
      screen.getByRole("button", { name: new RegExp(topic.title) })
    );
    expect(topics).toHaveLength(Object.keys(howItWorksCopy.learnMore.topics).length);
    for (const topic of topics) expect(topic).toHaveAttribute("aria-expanded", "false");
    const panel = (button: HTMLElement) =>
      document.getElementById(button.getAttribute("aria-controls") ?? "");
    const limits = screen.getByRole("button", {
      name: new RegExp(howItWorksCopy.learnMore.topics.limits.title),
    });
    expect(panel(limits)).toHaveAttribute("data-state", "closed");
    expect(
      screen.queryByRole("heading", { name: howItWorksCopy.limits.items[0]?.title })
    ).not.toBeInTheDocument();
    fireEvent.click(limits);
    expect(limits).toHaveAttribute("aria-expanded", "true");
    expect(panel(limits)).toHaveAttribute("data-state", "open");
    for (const limit of howItWorksCopy.limits.items) {
      expect(screen.getByRole("heading", { name: limit.title })).toBeInTheDocument();
    }
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(howItWorksCopy.learnMore.topics.flows.title) })
    );
    for (const flow of howItWorksCopy.flows) {
      expect(screen.getByRole("heading", { level: 4, name: flow.title })).toBeInTheDocument();
    }
    expect(screen.getByRole("img", { name: howItWorksCopy.swapDiagram.title })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(howItWorksCopy.learnMore.topics.check.title) })
    );
    expect(screen.getByRole("link", { name: howItWorksCopy.developersLink })).toHaveAttribute(
      "href",
      "/developers"
    );
  });

  it("proves every swap looks the same, with the test's trace and BscScan steps", () => {
    render(<HowItWorksPage />);
    const check = screen.getByRole("button", {
      name: new RegExp(howItWorksCopy.learnMore.topics.check.title),
    });
    fireEvent.click(check);
    expect(screen.getByText(howItWorksCopy.trace.lead)).toBeInTheDocument();
    const table = screen.getByRole("table", { name: howItWorksCopy.trace.caption });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent)
    ).toEqual(["What anyone can read", "USDT to BTC", "BTC to USDT", "Refund"]);
    for (const row of howItWorksCopy.trace.rows) {
      const cells = within(within(table).getByRole("row", { name: new RegExp(row.label) }))
        .getAllByRole("cell")
        .map((cell) => cell.textContent);
      expect(cells).toEqual([row.buy, row.sell, row.refund]);
      if (row.key !== "gas") expect(new Set(cells).size).toBe(1);
    }
    expect(screen.getByRole("button", { name: howItWorksCopy.trace.source })).toBeInTheDocument();
    expect(screen.queryByText(howItWorksCopy.trace.sourceNote)).not.toBeInTheDocument();
    for (const step of howItWorksCopy.trace.bscscanSteps) {
      expect(screen.getByText(step)).toBeInTheDocument();
    }
    const bscscan = screen.getByRole("link", { name: howItWorksCopy.trace.bscscanLink });
    expect(bscscan).toHaveAttribute(
      "href",
      `https://testnet.bscscan.com/address/${bscTestnetDeployment.pool}`
    );
    expect(bscscan).toHaveAttribute("target", "_blank");
  });

  it("gives every step the same dark round icon", () => {
    render(<HowItWorksPage />);
    const icons = Array.from(document.querySelectorAll("[data-step-icon]"));
    expect(icons).toHaveLength(howItWorksCopy.steps.length);
    for (const icon of icons) {
      expect(icon).toHaveClass("size-11", "rounded-full", "bg-accent", "text-accent-foreground");
    }
  });
});
