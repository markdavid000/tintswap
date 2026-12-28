import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { sharedCopy } from "./copy";
import { TokenPicker } from "./token-picker";

describe("TokenPicker", () => {
  it("groups tokens, filters by search and picks one", () => {
    const onPick = vi.fn();
    const onOpenChange = vi.fn();
    render(<TokenPicker open onOpenChange={onOpenChange} selected="USDT" onPick={onPick} />);
    expect(screen.getByRole("region", { name: sharedCopy.groups.stocks })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(sharedCopy.searchTokens), { target: { value: "tes" } });
    const stocks = screen.getByRole("region", { name: sharedCopy.groups.stocks });
    fireEvent.click(within(stocks).getByRole("button", { name: /Tesla/ }));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ key: "TSLA" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("says so when nothing matches", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(sharedCopy.searchTokens), { target: { value: "zzz" } });
    expect(screen.getByText(sharedCopy.noTokenFound)).toBeInTheDocument();
  });
});
