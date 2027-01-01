import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PanelToggle, SlideOutLayout } from "./slide-out-panel";

describe("SlideOutLayout", () => {
  it("keeps a closed panel out of reach and opens it beside the card", () => {
    const { rerender, container } = render(
      <SlideOutLayout open={false} panel={<button type="button">Inside</button>}>
        <p>Card</p>
      </SlideOutLayout>
    );
    expect(container.firstElementChild).toHaveAttribute("data-panel", "closed");
    expect(screen.getByText("Inside").closest("[inert]")).not.toBeNull();
    rerender(
      <SlideOutLayout open panel={<button type="button">Inside</button>}>
        <p>Card</p>
      </SlideOutLayout>
    );
    expect(container.firstElementChild).toHaveAttribute("data-panel", "open");
    expect(screen.getByText("Inside").closest("[inert]")).toBeNull();
    expect(screen.getByText("Card")).toBeVisible();
  });
});

describe("PanelToggle", () => {
  it("shows a count badge only when there are items and reports its state", () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <PanelToggle open={false} label="List" name="List" count={0} onToggle={onToggle} />
    );
    const button = screen.getByRole("button", { name: "List" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveTextContent(/^List$/);
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledOnce();
    rerender(<PanelToggle open label="List" name="List, 2 open" count={2} onToggle={onToggle} />);
    const open = screen.getByRole("button", { name: "List, 2 open" });
    expect(open).toHaveAttribute("aria-pressed", "true");
    expect(open).toHaveTextContent("List2");
  });
});
