import { OFFICIAL_TOKENS } from "@tintswap/contracts";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BNB_POOL_ADDRESS } from "@/config/bnb-chain-deployment.testing";
import { developersCopy } from "../copy";
import { DevelopersPage } from "./developers-page";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});
vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

describe("DevelopersPage with the BNB Chain pool deployed", () => {
  it("shows the BNB Chain pool's address", () => {
    render(<DevelopersPage />);
    expect(screen.getByText(BNB_POOL_ADDRESS)).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: developersCopy.openExplorer(developersCopy.contracts.bnbPool.name),
      })
    ).toHaveAttribute("href", `https://testnet.bscscan.com/address/${BNB_POOL_ADDRESS}`);
  });

  it("lists the official tokens behind their own switch, apart from TintSwap's", () => {
    render(<DevelopersPage />);
    const sets = screen.getByRole("radiogroup", { name: developersCopy.tokenSets });
    const tintswap = screen.getByRole("table", { name: developersCopy.tokensCaption });
    expect(within(tintswap).queryByText("BNB Chain USDT")).not.toBeInTheDocument();
    fireEvent.click(within(sets).getByRole("radio", { name: developersCopy.officialSet }));
    expect(
      screen.queryByRole("table", { name: developersCopy.tokensCaption })
    ).not.toBeInTheDocument();
    const official = screen.getByRole("table", { name: developersCopy.officialCaption });
    expect(within(official).getAllByRole("row")).toHaveLength(OFFICIAL_TOKENS.length + 1);
    const usdt = OFFICIAL_TOKENS[0];
    if (!usdt) throw new Error("Official USDT is missing.");
    expect(
      within(official).getByRole("link", {
        name: developersCopy.openExplorer(developersCopy.visibleLabel(usdt.symbol)),
      })
    ).toHaveAttribute("href", `https://testnet.bscscan.com/address/${usdt.address}`);
  });
});
