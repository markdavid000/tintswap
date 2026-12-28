import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sharedCopy } from "./copy";
import { Tint } from "./tint";

describe("Tint", () => {
  it("hides the amount from readers and says it is hidden", () => {
    render(<Tint sealed>{"1,250.5"}</Tint>);
    expect(screen.getByText(sharedCopy.hiddenAmount)).toBeInTheDocument();
    expect(screen.getByText("1,250.5").closest("[aria-hidden='true']")).not.toBeNull();
  });

  it("shows the amount once revealed", () => {
    render(<Tint sealed={false}>{"1,250.5"}</Tint>);
    expect(screen.queryByText(sharedCopy.hiddenAmount)).toBeNull();
    expect(screen.getByText("1,250.5").closest("[aria-hidden='true']")).toBeNull();
  });
});
