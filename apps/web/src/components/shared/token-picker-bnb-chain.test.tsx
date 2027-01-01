import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OFFICIAL_FAUCET_URL } from "@/config/chain";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { PublicBalances } from "@/hooks/use-public-balances";
import { sharedCopy } from "./copy";
import { TokenPicker } from "./token-picker";

const holdings = vi.hoisted(() => ({
  value: { status: "none" } as HiddenBalances,
  visible: { status: "none" } as PublicBalances,
}));
vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});
vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => holdings.value }));
vi.mock("@/hooks/use-public-balances", () => ({ usePublicBalances: () => holdings.visible }));

function bnbChainSection() {
  return within(screen.getByRole("region", { name: sharedCopy.pools["bnb-chain"] }));
}

describe("TokenPicker with BNB Chain tokens", () => {
  beforeEach(() => {
    holdings.value = { status: "none" };
    holdings.visible = { status: "none" };
  });

  it("links to the BNB Chain faucet when the wallet holds none of their tokens", () => {
    holdings.visible = { status: "ready", amounts: new Map([["USDT", 5_000_000n]]) };
    render(
      <TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} side="visible" />
    );
    expect(bnbChainSection().getByText(sharedCopy.noBnbChainTokens)).toBeInTheDocument();
    expect(
      bnbChainSection().getByRole("link", { name: sharedCopy.getBnbChainTokens })
    ).toHaveAttribute("href", OFFICIAL_FAUCET_URL);
  });

  it("shows what the wallet holds instead once it has some", () => {
    holdings.visible = { status: "ready", amounts: new Map([["BSC_USDT", 12_000_000n]]) };
    render(
      <TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} side="visible" />
    );
    expect(bnbChainSection().queryByText(sharedCopy.noBnbChainTokens)).not.toBeInTheDocument();
    expect(bnbChainSection().getByText("12")).toBeInTheDocument();
  });

  it("waits for balances before suggesting the faucet", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    expect(bnbChainSection().queryByText(sharedCopy.noBnbChainTokens)).not.toBeInTheDocument();
  });

  it("shows only the pools asked for, without section titles", () => {
    render(
      <TokenPicker
        open
        onOpenChange={vi.fn()}
        selected={null}
        onPick={vi.fn()}
        pools={["tintswap"]}
      />
    );
    expect(
      screen.queryByRole("region", { name: sharedCopy.pools["bnb-chain"] })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(sharedCopy.pools.tintswap)).not.toBeInTheDocument();
  });

  it("finds BNB Chain tokens by search and picks one", () => {
    const onPick = vi.fn();
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={onPick} />);
    fireEvent.change(screen.getByLabelText(sharedCopy.searchTokens), { target: { value: "btcb" } });
    fireEvent.click(bnbChainSection().getByRole("button", { name: /BNB Chain BTCB/ }));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ key: "BSC_BTCB" }));
  });

  it("shows TintSwap's USDT and BNB Chain's USDT once each, in their own pools", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    const tintswap = within(screen.getByRole("region", { name: sharedCopy.pools.tintswap }));
    expect(tintswap.getAllByRole("button", { name: /USDT/ })).toHaveLength(1);
    expect(tintswap.queryByRole("button", { name: /BNB Chain/ })).toBeNull();
    expect(bnbChainSection().getAllByRole("button", { name: /USDT/ })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /USDT/ })).toHaveLength(2);
  });

  it("leaves out official tokens that have no supply yet", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    expect(bnbChainSection().getByRole("button", { name: /BNB Chain DAI/ })).toBeInTheDocument();
    expect(bnbChainSection().queryByRole("button", { name: /BNB Chain BUSD/ })).toBeNull();
    expect(bnbChainSection().queryByRole("button", { name: /BNB Chain XRP/ })).toBeNull();
  });
});
