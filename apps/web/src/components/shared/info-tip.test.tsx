import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InfoTip } from "./info-tip";

describe("InfoTip", () => {
  it("shows its note on hover and hides it after the pointer leaves", async () => {
    render(<InfoTip label="About amounts">Only you can see the amount.</InfoTip>);
    const button = screen.getByRole("button", { name: "About amounts" });
    expect(screen.queryByText("Only you can see the amount.")).not.toBeInTheDocument();
    fireEvent.mouseEnter(button);
    expect(await screen.findByText("Only you can see the amount.")).toBeInTheDocument();
    fireEvent.mouseLeave(button);
    await waitFor(() =>
      expect(screen.queryByText("Only you can see the amount.")).not.toBeInTheDocument()
    );
  });

  it("opens on tap or click for touch screens and keyboards", async () => {
    render(<InfoTip label="About fees">Fees are small.</InfoTip>);
    fireEvent.click(screen.getByRole("button", { name: "About fees" }));
    expect(await screen.findByText("Fees are small.")).toBeInTheDocument();
  });
});
