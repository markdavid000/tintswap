import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import PortfolioPage from "../page";
import PortfolioOverviewPage from "./page";

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const NOW = 1_800_000_000;

const state = vi.hoisted(() => ({
  activity: { status: "loading" } as RecentActivity,
}));

vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({ state: { status: "connected", address: ME } }),
}));
vi.mock("@/hooks/use-public-balances", () => ({
  usePublicBalances: () => ({ status: "empty" }),
}));
vi.mock("@/hooks/use-hidden-balances", () => ({
  useHiddenBalances: () => ({ status: "empty" }),
}));
vi.mock("@/hooks/use-live-prices", () => ({
  useLivePrices: () => ({ status: "ready", prices: new Map() }),
}));
vi.mock("@/hooks/use-local-currency", () => ({
  useLocalCurrency: () => ({ currency: "USD", setCurrency: vi.fn() }),
}));
vi.mock("@/hooks/use-recent-activity", () => ({
  useRecentActivity: () => state.activity,
}));
vi.mock("wagmi", () => ({
  useReadContracts: () => ({ data: undefined }),
  useTransactionReceipt: () => ({}),
}));

function renderPage(Page: () => React.JSX.Element) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>
  );
}

describe("Portfolio overview page", () => {
  beforeEach(() => {
    state.activity = { status: "ready", checkedAt: NOW, entries: [] };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          status: "ready",
          records: [
            {
              hash: `0x${"a".repeat(64)}`,
              time: NOW - 30,
              from: FRIEND,
              to: ME,
              value: "2000000000000000000",
              kind: "coin",
            },
          ],
        })
      )
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["/portfolio", PortfolioPage],
    ["/portfolio/overview", PortfolioOverviewPage],
  ])(
    "%s shows the wallet's full history in recent activity, not only TintSwap's own entries",
    async (_path, Page) => {
      renderPage(Page);
      const recent = within(screen.getByRole("region", { name: "Recent activity" }));
      expect(await recent.findByText("Received")).toBeInTheDocument();
      expect(recent.queryByText(sharedCopy.activity.empty)).not.toBeInTheDocument();
    }
  );
});
