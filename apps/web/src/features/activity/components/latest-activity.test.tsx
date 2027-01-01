import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import type { Activity } from "@/lib/activity";
import { activityCopy } from "../copy";
import type { WalletHistory } from "../hooks/use-wallet-history";
import { LatestActivity } from "./latest-activity";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");
const PAIR: [AppToken, AppToken] = [usdt, btc];

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const NOW = 1_800_000_000;

const state = vi.hoisted(() => ({
  activity: { status: "loading" } as RecentActivity,
  history: { status: "loading" } as WalletHistory,
  user: undefined as string | null | undefined,
  historyUser: undefined as string | null | undefined,
}));

vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({ state: { status: "connected", address: ME } }),
}));
vi.mock("@/hooks/use-live-prices", () => ({
  useLivePrices: () => ({ status: "ready", prices: new Map() }),
}));
vi.mock("@/hooks/use-local-currency", () => ({
  useLocalCurrency: () => ({ currency: "USD", setCurrency: vi.fn() }),
}));
vi.mock("@/hooks/use-recent-activity", () => ({
  useRecentActivity: (user: string | null) => {
    state.user = user;
    return state.activity;
  },
}));
vi.mock("../hooks/use-wallet-history", () => ({
  useWalletHistory: (user: string | null) => {
    state.historyUser = user;
    return state.history;
  },
}));
vi.mock("wagmi", () => ({
  useReadContracts: () => ({ data: undefined }),
  useTransactionReceipt: () => ({}),
}));

function swaps(count: number): Activity[] {
  return Array.from({ length: count }, (_, index) => ({
    kind: "swap" as const,
    hash: `0x${String(index).repeat(64)}` as `0x${string}`,
    time: NOW - (index + 1) * 60,
    tokens: PAIR,
  }));
}

const region = () => within(screen.getByRole("region", { name: activityCopy.recent }));
const details = (title: string) => ({ name: activityCopy.openDetails(title) });

describe("LatestActivity", () => {
  beforeEach(() => {
    state.activity = { status: "ready", checkedAt: NOW, entries: [] };
    state.history = { status: "ready", records: [] };
  });

  it("shows loading until TintSwap and the wallet history both answer", () => {
    state.history = { status: "loading" };
    render(<LatestActivity />);
    const section = screen.getByRole("region", { name: activityCopy.recent });
    expect(section.querySelector("[aria-busy]")).not.toBeNull();
    expect(within(section).queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("shows the latest five of the merged list, wallet history included, with a link to all", () => {
    state.activity = { status: "ready", checkedAt: NOW, entries: swaps(6) };
    state.history = {
      status: "ready",
      records: [
        {
          hash: `0x${"a".repeat(64)}`,
          time: NOW - 10,
          from: FRIEND,
          to: ME,
          value: "1234567000000000000000",
          kind: "coin",
        },
      ],
    };
    render(<LatestActivity />);
    const rows = region().getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    const first = within(rows[0] as HTMLElement);
    expect(first.getByText(activityCopy.kinds.received)).toBeInTheDocument();
    expect(first.getByText("+1.23K tBNB")).toHaveAttribute("title", "+1,234.567 tBNB");
    expect(region().getByRole("link", { name: activityCopy.viewAll })).toHaveAttribute(
      "href",
      "/portfolio/activity"
    );
    expect(state.user).toBe(ME);
    expect(state.historyUser).toBe(ME);
  });

  it("opens the same details window as the activity page", async () => {
    state.activity = { status: "ready", checkedAt: NOW, entries: swaps(1) };
    render(<LatestActivity />);
    await act(async () => {
      fireEvent.click(region().getByRole("button", details(activityCopy.kinds.swap)));
    });
    expect(screen.getByRole("dialog", { name: activityCopy.kinds.swap })).toBeInTheDocument();
  });

  it("says when there is nothing yet", () => {
    render(<LatestActivity />);
    expect(region().getByText(sharedCopy.activity.empty)).toBeInTheDocument();
  });

  it("offers a retry when the activity fails to load", () => {
    const retry = vi.fn();
    state.activity = { status: "failed", retry };
    render(<LatestActivity />);
    expect(region().getByRole("alert")).toHaveTextContent(sharedCopy.activity.failed);
    fireEvent.click(region().getByRole("button", { name: sharedCopy.activity.retry }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
