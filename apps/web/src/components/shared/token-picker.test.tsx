import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { PublicBalances } from "@/hooks/use-public-balances";
import { sharedCopy } from "./copy";
import { TokenPicker } from "./token-picker";

const holdings = vi.hoisted(() => ({
  value: { status: "none" } as HiddenBalances,
  visible: { status: "none" } as PublicBalances,
}));
vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withoutBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withoutBnbChainDeployment(await importOriginal());
});
vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => holdings.value }));
vi.mock("@/hooks/use-public-balances", () => ({ usePublicBalances: () => holdings.visible }));

describe("TokenPicker before the BNB Chain tokens are deployed", () => {
  beforeEach(() => {
    holdings.value = { status: "none" };
    holdings.visible = { status: "none" };
  });

  it("lists the visible versions with visible balances on the visible side", () => {
    holdings.value = { status: "revealed", amounts: new Map([["USDT", 5_000_000n]]) };
    holdings.visible = { status: "ready", amounts: new Map([["USDT", 42_000_000n]]) };
    render(
      <TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} side="visible" />
    );
    const dollars = within(screen.getByRole("region", { name: sharedCopy.groups.dollars }));
    expect(dollars.getByText("tUSDT")).toBeInTheDocument();
    expect(dollars.getByText("42")).toBeInTheDocument();
    expect(dollars.queryByText("5")).not.toBeInTheDocument();
    expect(screen.getByText("BNB", { selector: "span.text-sm" })).toBeInTheDocument();
  });

  it("sends a wallet with no visible tokens to the faucet", () => {
    holdings.visible = { status: "empty" };
    render(
      <TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} side="visible" />
    );
    expect(screen.getByText(sharedCopy.noVisibleHoldings)).toBeInTheDocument();
  });

  it("shows each token once, with the amount you hold beside it", () => {
    const usdt = findToken("USDT");
    if (!usdt) throw new Error("USDT is missing.");
    holdings.value = { status: "revealed", amounts: new Map([["USDT", 999_000_000n]]) };
    const onPick = vi.fn();
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={onPick} />);
    expect(screen.getAllByRole("button", { name: /USDT/ })).toHaveLength(1);
    const dollars = within(screen.getByRole("region", { name: sharedCopy.groups.dollars }));
    expect(dollars.getByText("999")).toBeInTheDocument();
    fireEvent.click(dollars.getByRole("button", { name: /USDT/ }));
    expect(onPick).toHaveBeenCalledWith(usdt);
  });

  it("marks the tokens you hold as hidden until revealed", () => {
    holdings.value = {
      status: "sealed",
      held: new Set(["USDT"]),
      reveal: vi.fn(),
      revealing: false,
    };
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    const dollars = within(screen.getByRole("region", { name: sharedCopy.groups.dollars }));
    expect(dollars.getAllByText(sharedCopy.hiddenAmount)).toHaveLength(1);
    expect(
      within(dollars.getByRole("button", { name: /USDT/ })).getByText(sharedCopy.hiddenAmount)
    ).toBeInTheDocument();
  });

  it("tells a wallet with no tokens yet to get some from the faucet, and still lists every token", () => {
    holdings.value = { status: "empty" };
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    expect(screen.getByText(sharedCopy.noHoldings)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: sharedCopy.getTokens })).toHaveAttribute(
      "href",
      "/faucet"
    );
    expect(screen.getByRole("region", { name: sharedCopy.groups.crypto })).toBeInTheDocument();
  });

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
