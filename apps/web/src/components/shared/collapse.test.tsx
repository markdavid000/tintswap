import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Collapse } from "./collapse";

describe("Collapse", () => {
  it("keeps closed content out of reach and marks its state for the height transition", () => {
    const { rerender } = render(
      <Collapse open={false} id="more">
        <button type="button">Inside</button>
      </Collapse>
    );
    const region = document.getElementById("more");
    expect(region).toHaveAttribute("data-state", "closed");
    expect(region).toHaveAttribute("inert");
    expect(screen.queryByRole("button", { name: "Inside" })).not.toBeInTheDocument();
    rerender(
      <Collapse open id="more">
        <button type="button">Inside</button>
      </Collapse>
    );
    expect(region).toHaveAttribute("data-state", "open");
    expect(region).not.toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "Inside" })).toBeInTheDocument();
  });

  it("animates rows and fades, and stays still for reduced motion", () => {
    render(
      <Collapse open={false} id="anim">
        <p>Text</p>
      </Collapse>
    );
    const region = document.getElementById("anim");
    expect(region?.className).toContain("transition-[grid-template-rows,opacity]");
    expect(region?.className).toContain("motion-reduce:transition-none");
  });
});
