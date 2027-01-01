import { bscTestnetDeployment } from "@tintswap/contracts";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appTokens, findToken } from "@/config/tokens";
import { siteConfig } from "@/config/site";
import { developersCopy } from "../copy";
import { DevelopersPage } from "./developers-page";

const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const writeText = vi.hoisted(() => vi.fn((_text: string) => Promise.resolve()));

vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withoutBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withoutBnbChainDeployment(await importOriginal());
});

describe("DevelopersPage before the BNB Chain pool is deployed", () => {
  beforeEach(() => {
    writeText.mockClear();
    notify.success.mockClear();
    notify.error.mockClear();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });

  it("shows every contract address with a BscScan link and the repository", () => {
    render(<DevelopersPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: developersCopy.title })
    ).toBeInTheDocument();
    expect(screen.getByText(bscTestnetDeployment.pool)).toBeInTheDocument();
    expect(screen.getByText(bscTestnetDeployment.prices)).toBeInTheDocument();
    expect(screen.getByText(bscTestnetDeployment.faucet)).toBeInTheDocument();
    expect(screen.getByText(bscTestnetDeployment.bnbShield)).toBeInTheDocument();
    expect(
      screen.queryByRole("radiogroup", { name: developersCopy.tokenSets })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: developersCopy.openExplorer("TintSwapPool") })
    ).toHaveAttribute("href", `https://testnet.bscscan.com/address/${bscTestnetDeployment.pool}`);
    expect(screen.getByRole("link", { name: developersCopy.repo })).toHaveAttribute(
      "href",
      siteConfig.repoUrl
    );
  });

  it("shows every address in full on one line, scrolling inside its card when narrow", () => {
    render(<DevelopersPage />);
    const addresses = Array.from(document.querySelectorAll("code[data-address]"));
    expect(addresses.length).toBeGreaterThan(0);
    for (const code of addresses) {
      expect(code.textContent).toMatch(/^0x[0-9a-fA-F]{40}$/);
      expect(code).toHaveClass("font-mono", "whitespace-nowrap");
      expect(code.textContent).not.toContain("…");
      expect(code.parentElement).toHaveClass("overflow-x-auto", "min-w-0");
    }
    const prices = screen.getByText(bscTestnetDeployment.prices);
    expect(prices.getBoundingClientRect().height).toBeLessThan(24);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  });

  it("keeps section notes behind info buttons by the headings", async () => {
    render(<DevelopersPage />);
    expect(screen.queryByText(developersCopy.contractsLead)).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: developersCopy.about(developersCopy.nav.contracts) })
    );
    expect(await screen.findByText(developersCopy.contractsLead)).toBeInTheDocument();
  });

  it("copies a contract address", async () => {
    render(<DevelopersPage />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: developersCopy.copyAddress("TintSwapPool") })
      );
    });
    expect(writeText).toHaveBeenCalledWith(bscTestnetDeployment.pool);
    expect(notify.success).toHaveBeenCalledWith(developersCopy.copied, { id: "developers-copy" });
  });

  it("lists the visible and hidden address of every token", async () => {
    render(<DevelopersPage />);
    const table = screen.getByRole("table", { name: developersCopy.tokensCaption });
    expect(within(table).getAllByRole("row")).toHaveLength(appTokens.length + 1);
    const btc = findToken("BTC");
    if (!btc) throw new Error("BTC missing");
    await act(async () => {
      fireEvent.click(
        within(table).getByRole("button", {
          name: developersCopy.copyAddress(developersCopy.hiddenLabel(btc.hiddenSymbol)),
        })
      );
    });
    expect(writeText).toHaveBeenCalledWith(btc.confidentialAddress);
    expect(
      within(table).getByRole("link", {
        name: developersCopy.openExplorer(developersCopy.visibleLabel(btc.publicSymbol)),
      })
    ).toHaveAttribute("href", `https://testnet.bscscan.com/address/${btc.address}`);
  });

  it("shows integration code with live addresses and copies it", async () => {
    render(<DevelopersPage />);
    const examples = screen.getByRole("radiogroup", { name: developersCopy.snippetTabs });
    expect(
      screen.getByRole("article", { name: developersCopy.snippets.balance.title })
    ).toBeInTheDocument();
    fireEvent.click(
      within(examples).getByRole("radio", { name: developersCopy.snippetTabLabels.swap })
    );
    expect(
      screen.queryByRole("article", { name: developersCopy.snippets.balance.title })
    ).not.toBeInTheDocument();
    const swap = screen.getByRole("article", { name: developersCopy.snippets.swap.title });
    expect(within(swap).getByText("import")).toHaveClass("text-code-keyword");
    for (const call of within(swap).getAllByText("writeContract")) {
      expect(call).toHaveClass("text-code-function");
    }
    expect(within(swap).getByText(new RegExp(bscTestnetDeployment.pool))).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(
        within(swap).getByRole("button", {
          name: developersCopy.copyCode(developersCopy.snippets.swap.title),
        })
      );
    });
    expect(writeText.mock.calls[0]?.[0]).toContain('functionName: "swap"');
    expect(notify.success).toHaveBeenCalledWith(developersCopy.codeCopied, {
      id: "developers-copy",
    });
    expect(screen.getByRole("heading", { name: developersCopy.pricesTitle })).toBeInTheDocument();
    expect(screen.getByText(/older than 60 seconds/)).toBeInTheDocument();
  });

  it("says so when the browser refuses to copy", async () => {
    writeText.mockImplementationOnce(() => Promise.reject(new Error("blocked")));
    render(<DevelopersPage />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: developersCopy.copyAddress("TintFaucet") })
      );
    });
    expect(notify.error).toHaveBeenCalledWith(developersCopy.copyFailed, {
      id: "developers-copy",
    });
  });
});
