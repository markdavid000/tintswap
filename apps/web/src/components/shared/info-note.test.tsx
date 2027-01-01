import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InfoNote } from "./info-note";

describe("InfoNote", () => {
  it("shows the note with an info icon at a readable size", () => {
    render(<InfoNote id="note">Only you can see this.</InfoNote>);
    const note = screen.getByText("Only you can see this.").closest("p");
    expect(note).toHaveAttribute("id", "note");
    expect(note).toHaveClass("text-[15px]", "sm:text-base", "text-muted-foreground");
    expect(note?.querySelector("svg")?.closest("[aria-hidden]")).not.toBeNull();
  });

  it("takes a different icon when a page needs one", () => {
    render(<InfoNote icon={<span data-testid="eye" />}>Hidden</InfoNote>);
    expect(screen.getByTestId("eye")).toBeInTheDocument();
  });

  it("accepts extra classes for spacing", () => {
    render(<InfoNote className="mt-4">Note</InfoNote>);
    expect(screen.getByText("Note").closest("p")).toHaveClass("mt-4", "flex");
  });
});
