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

function tab(name: string) {
  return screen.getByRole("radio", { name });
}

function bnbChainList() {
  return within(screen.getByRole("region", { name: sharedCopy.pools["bnb-chain"] }));
}

function showBnbChain() {
  fireEvent.click(tab(sharedCopy.tabs["bnb-chain"]));
}

function search(value: string) {
  fireEvent.change(screen.getByLabelText(sharedCopy.searchTokens), { target: { value } });
}

describe("TokenPicker with BNB Chain tokens", () => {
  beforeEach(() => {
    holdings.value = { status: "none" };
    holdings.visible = { status: "none" };
  });

  it("opens on the TintSwap tab and switches to BNB Chain tokens", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    expect(tab(sharedCopy.tabs.tintswap)).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("region", { name: sharedCopy.pools.tintswap })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /BNB Chain/ })).toBeNull();
    showBnbChain();
    expect(tab(sharedCopy.tabs["bnb-chain"])).toHaveAttribute("aria-checked", "true");
    expect(bnbChainList().getByRole("button", { name: /BNB Chain USDT/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: sharedCopy.pools.tintswap })).toBeNull();
  });

  it("opens on the tab of the token already chosen", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected="BSC_ETH" onPick={vi.fn()} />);
    expect(tab(sharedCopy.tabs["bnb-chain"])).toHaveAttribute("aria-checked", "true");
  });

  it("links to the BNB Chain faucet when the wallet holds none of their tokens", () => {
    holdings.visible = { status: "ready", amounts: new Map([["USDT", 5_000_000n]]) };
    render(
      <TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} side="visible" />
    );
    expect(screen.queryByText(sharedCopy.noBnbChainTokens)).not.toBeInTheDocument();
    showBnbChain();
    expect(bnbChainList().getByText(sharedCopy.noBnbChainTokens)).toBeInTheDocument();
    expect(
      bnbChainList().getByRole("link", { name: sharedCopy.getBnbChainTokens })
    ).toHaveAttribute("href", OFFICIAL_FAUCET_URL);
  });

  it("shows what the wallet holds instead once it has some", () => {
    holdings.visible = { status: "ready", amounts: new Map([["BSC_USDT", 12_000_000n]]) };
    render(
      <TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} side="visible" />
    );
    showBnbChain();
    expect(bnbChainList().queryByText(sharedCopy.noBnbChainTokens)).not.toBeInTheDocument();
    expect(bnbChainList().getByText("12")).toBeInTheDocument();
  });

  it("waits for balances before suggesting the faucet", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    showBnbChain();
    expect(bnbChainList().queryByText(sharedCopy.noBnbChainTokens)).not.toBeInTheDocument();
  });

  it("shows no tabs when only one pool is asked for", () => {
    render(
      <TokenPicker
        open
        onOpenChange={vi.fn()}
        selected={null}
        onPick={vi.fn()}
        pools={["tintswap"]}
      />
    );
    expect(screen.queryByRole("radiogroup", { name: sharedCopy.tabs.label })).toBeNull();
    expect(screen.queryByRole("button", { name: /BNB Chain/ })).toBeNull();
  });

  it("searches within the open tab and picks a BNB Chain token", () => {
    const onPick = vi.fn();
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={onPick} />);
    showBnbChain();
    search("btcb");
    expect(bnbChainList().getAllByRole("button")).toHaveLength(1);
    fireEvent.click(bnbChainList().getByRole("button", { name: /BNB Chain BTCB/ }));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ key: "BSC_BTCB" }));
  });

  it("keeps each tab's USDT apart", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    search("usdt");
    expect(screen.getAllByRole("button", { name: /USDT/ })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /BNB Chain USDT/ })).toBeNull();
    showBnbChain();
    expect(bnbChainList().getAllByRole("button", { name: /USDT/ })).toHaveLength(1);
  });

  it("points to the other tab when the search only matches there", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    search("btcb");
    expect(screen.getByText(sharedCopy.noTokenFound)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.foundIn["bnb-chain"] }));
    expect(tab(sharedCopy.tabs["bnb-chain"])).toHaveAttribute("aria-checked", "true");
    expect(bnbChainList().getByRole("button", { name: /BNB Chain BTCB/ })).toBeInTheDocument();
  });

  it("gives no hint when nothing matches anywhere", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    search("nothing like this");
    expect(screen.getByText(sharedCopy.noTokenFound)).toBeInTheDocument();
    expect(screen.queryByText(sharedCopy.matchElsewhere)).toBeNull();
  });

  it("opens on the locked group's tab and turns the other tab off", () => {
    render(
      <TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} lock="bnb-chain" />
    );
    expect(tab(sharedCopy.tabs["bnb-chain"])).toHaveAttribute("aria-checked", "true");
    expect(tab(sharedCopy.tabs.tintswap)).toBeDisabled();
    expect(screen.getByRole("button", { name: sharedCopy.tabs.lockedInfo })).toBeInTheDocument();
    search("tesla");
    expect(screen.queryByText(sharedCopy.matchElsewhere)).toBeNull();
  });

  it("leaves out official tokens that have no supply yet", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    showBnbChain();
    expect(bnbChainList().getByRole("button", { name: /BNB Chain DAI/ })).toBeInTheDocument();
    expect(bnbChainList().queryByRole("button", { name: /BNB Chain BUSD/ })).toBeNull();
    expect(bnbChainList().queryByRole("button", { name: /BNB Chain XRP/ })).toBeNull();
  });

  it("shows the official DAI logo with the BNB Chain badge", () => {
    render(<TokenPicker open onOpenChange={vi.fn()} selected={null} onPick={vi.fn()} />);
    showBnbChain();
    const dai = bnbChainList().getByRole("button", { name: /BNB Chain DAI/ });
    const images = Array.from(dai.querySelectorAll("img")).map((image) =>
      image.getAttribute("src")
    );
    expect(images).toEqual(["/tokens/dai.png", "/tokens/bnb.svg"]);
  });
});
