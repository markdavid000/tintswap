import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { Activity } from "@/lib/activity";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import type { WalletState } from "@/hooks/use-wallet";
import { activityCopy } from "../copy";
import type * as StatementModule from "../hooks/use-statement";
import type { WalletHistory } from "../hooks/use-wallet-history";
import { ActivityPage } from "./activity-page";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const NOW = 1_800_000_000;
const SWAP_HASH = `0x${"1".repeat(64)}` as const;
const GIFT_HASH = `0x${"3".repeat(64)}` as const;

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  activity: { status: "loading" } as RecentActivity,
  history: { status: "loading" } as WalletHistory,
  user: undefined as string | null | undefined,
  historyUser: undefined as string | null | undefined,
  hidden: { status: "none" } as HiddenBalances,
  statementEntries: 0,
}));

vi.mock("../hooks/use-statement", async (importOriginal) => {
  const actual = await importOriginal<typeof StatementModule>();
  return {
    useStatement: (options: Parameters<typeof actual.useStatement>[0]) => {
      state.statementEntries = options.entries.length;
      return actual.useStatement(options);
    },
  };
});

vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => state.hidden }));
vi.mock("@/hooks/use-live-prices", () => ({
  useLivePrices: () => ({ status: "ready", prices: new Map() }),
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
vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [],
    connecting: false,
    connect: vi.fn(),
    switching: false,
    disconnect: vi.fn(),
  }),
}));

const swapEntry: Activity = {
  kind: "swap" as const,
  hash: SWAP_HASH,
  time: NOW - 60,
  tokens: [usdt, btc] as [typeof usdt, typeof btc],
};
const sendEntry: Activity = {
  kind: "send" as const,
  hash: `0x${"2".repeat(64)}` as const,
  time: NOW - 120,
  tokens: [usdt] as [typeof usdt],
  amount: 5_000_000n,
  to: FRIEND,
};

function ready(entries: Activity[]) {
  state.activity = { status: "ready", checkedAt: NOW, entries };
}

const download = () => screen.getByRole("button", { name: activityCopy.statement.download });
const row = (title: string) =>
  screen.queryByRole("button", { name: activityCopy.openDetails(title) });

describe("ActivityPage", () => {
  beforeEach(() => {
    state.wallet = { status: "connected", address: ME };
    state.activity = { status: "loading" };
    state.history = { status: "ready", records: [] };
    state.hidden = { status: "none" };
  });

  it("renders nothing and looks nothing up until the portfolio frame has a wallet", () => {
    state.wallet = { status: "disconnected" };
    const { container } = render(<ActivityPage />);
    expect(container).toBeEmptyDOMElement();
    expect(state.user).toBeNull();
    expect(state.historyUser).toBeNull();
  });

  it("shows loading until both TintSwap and the wallet history answer", () => {
    state.history = { status: "loading" };
    ready([swapEntry]);
    const { rerender } = render(<ActivityPage />);
    expect(document.querySelector("[aria-busy]")).not.toBeNull();
    expect(download()).toBeDisabled();
    state.history = { status: "ready", records: [] };
    rerender(<ActivityPage />);
    expect(row(activityCopy.kinds.swap)).toBeInTheDocument();
    expect(download()).toBeEnabled();
  });

  it("merges the wallet history, letting TintSwap's own entry win for the same receipt", () => {
    ready([swapEntry, sendEntry]);
    state.history = {
      status: "ready",
      records: [
        { hash: SWAP_HASH, time: NOW - 60, from: ME, to: FRIEND, value: "0", kind: "call" },
        {
          hash: GIFT_HASH,
          time: NOW - 30,
          from: FRIEND,
          to: ME,
          value: "250000000000000000",
          kind: "coin",
        },
      ],
    };
    render(<ActivityPage />);
    expect(screen.getByText(activityCopy.count(3))).toBeInTheDocument();
    expect(screen.queryByText(activityCopy.kinds.app)).not.toBeInTheDocument();
    const gift = row(activityCopy.kinds.received);
    if (!gift) throw new Error("Received row missing");
    expect(within(gift).getByText("+0.25 tBNB")).toBeInTheDocument();
    expect(within(gift).getByText("0x8B42…57f2")).toBeInTheDocument();
    const swap = row(activityCopy.kinds.swap);
    if (!swap) throw new Error("Swap row missing");
    expect(within(swap).getByText(sharedCopy.hiddenAmount)).toBeInTheDocument();
    expect(screen.queryByText(activityCopy.incomplete)).not.toBeInTheDocument();
  });

  it("filters by type and time, and searches by token or address", () => {
    ready([swapEntry, sendEntry]);
    render(<ActivityPage />);
    fireEvent.change(screen.getByLabelText(activityCopy.filters.typeLabel), {
      target: { value: "send" },
    });
    expect(row(activityCopy.kinds.swap)).not.toBeInTheDocument();
    expect(row(activityCopy.kinds.send)).toBeInTheDocument();
    expect(download()).toBeEnabled();
    fireEvent.change(screen.getByLabelText(activityCopy.filters.typeLabel), {
      target: { value: "shield" },
    });
    expect(screen.getByText(activityCopy.noneMatch)).toBeInTheDocument();
    expect(download()).toBeDisabled();
    fireEvent.change(screen.getByLabelText(activityCopy.filters.typeLabel), {
      target: { value: "all" },
    });
    fireEvent.change(screen.getByLabelText(activityCopy.filters.searchLabel), {
      target: { value: "btc" },
    });
    expect(row(activityCopy.kinds.swap)).toBeInTheDocument();
    expect(row(activityCopy.kinds.send)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(activityCopy.filters.searchLabel), {
      target: { value: FRIEND.slice(0, 8) },
    });
    expect(row(activityCopy.kinds.send)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(activityCopy.filters.searchLabel), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByLabelText(activityCopy.filters.timeLabel), {
      target: { value: "today" },
    });
    expect(row(activityCopy.kinds.swap)).toBeInTheDocument();
  });

  it("opens the details window instead of leaving for BscScan", async () => {
    ready([swapEntry]);
    render(<ActivityPage />);
    expect(screen.queryByRole("link", { name: /BscScan/ })).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: activityCopy.openDetails(activityCopy.kinds.swap) })
      );
    });
    const dialog = screen.getByRole("dialog", { name: activityCopy.kinds.swap });
    expect(
      within(dialog).getByRole("link", { name: activityCopy.details.seeReceipt })
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: activityCopy.details.close }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("notes the list may be incomplete when the wallet history is unavailable", async () => {
    ready([swapEntry]);
    state.history = { status: "unavailable" };
    render(<ActivityPage />);
    fireEvent.click(screen.getByRole("button", { name: activityCopy.incompleteAbout }));
    expect(await screen.findByText(activityCopy.incomplete)).toBeInTheDocument();
    expect(row(activityCopy.kinds.swap)).toBeInTheDocument();
  });

  it("points an empty wallet to the faucet", () => {
    ready([]);
    render(<ActivityPage />);
    expect(screen.getByRole("link", { name: sharedCopy.getTokens })).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("offers the statement for what the filters show, plus revealed balances", () => {
    ready([swapEntry]);
    const { rerender } = render(<ActivityPage />);
    expect(download()).toHaveAccessibleDescription(activityCopy.statement.hint);
    fireEvent.change(screen.getByLabelText(activityCopy.filters.typeLabel), {
      target: { value: "send" },
    });
    expect(download()).toBeDisabled();
    state.hidden = { status: "revealed", amounts: new Map([["USDT", 1n]]) };
    rerender(<ActivityPage />);
    expect(download()).toBeEnabled();
  });

  it("offers a retry when it fails", () => {
    const retry = vi.fn();
    state.activity = { status: "failed", retry };
    render(<ActivityPage />);
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.activity.retry }));
    expect(retry).toHaveBeenCalled();
  });

  describe("pages", () => {
    const many = (count: number): Activity[] =>
      Array.from({ length: count }, (_, index) => ({
        kind: "swap" as const,
        hash: `0x${index.toString(16).padStart(64, "0")}` as const,
        time: NOW - index * 60,
        tokens: [usdt, btc] as [typeof usdt, typeof btc],
      }));
    const rows = () =>
      screen.getAllByRole("button", { name: activityCopy.openDetails(activityCopy.kinds.swap) });
    const pages = () => within(screen.getByRole("navigation", { name: activityCopy.pages.label }));
    const current = () => pages().getByRole("button", { current: "page" }).textContent;

    it("shows ten entries a page with previous, numbered and next controls", () => {
      ready(many(23));
      render(<ActivityPage />);
      expect(rows()).toHaveLength(10);
      expect(current()).toBe("1");
      expect(pages().getByRole("button", { name: activityCopy.pages.previous })).toBeDisabled();
      expect(pages().getByText(activityCopy.pages.position(1, 3))).toBeInTheDocument();
      fireEvent.click(pages().getByRole("button", { name: activityCopy.pages.next }));
      expect(current()).toBe("2");
      expect(rows()).toHaveLength(10);
      fireEvent.click(pages().getByRole("button", { name: activityCopy.pages.page(3) }));
      expect(rows()).toHaveLength(3);
      expect(pages().getByRole("button", { name: activityCopy.pages.next })).toBeDisabled();
      fireEvent.click(pages().getByRole("button", { name: activityCopy.pages.previous }));
      expect(current()).toBe("2");
    });

    it("hides the page controls when everything fits on one page", () => {
      ready(many(10));
      render(<ActivityPage />);
      expect(rows()).toHaveLength(10);
      expect(
        screen.queryByRole("navigation", { name: activityCopy.pages.label })
      ).not.toBeInTheDocument();
    });

    it("goes back to the first page when a filter or the search changes", () => {
      ready(many(23));
      render(<ActivityPage />);
      fireEvent.click(pages().getByRole("button", { name: activityCopy.pages.page(3) }));
      fireEvent.change(screen.getByLabelText(activityCopy.filters.timeLabel), {
        target: { value: "month" },
      });
      expect(current()).toBe("1");
      fireEvent.click(pages().getByRole("button", { name: activityCopy.pages.page(2) }));
      fireEvent.change(screen.getByLabelText(activityCopy.filters.searchLabel), {
        target: { value: "usdt" },
      });
      expect(current()).toBe("1");
      fireEvent.click(pages().getByRole("button", { name: activityCopy.pages.page(2) }));
      fireEvent.change(screen.getByLabelText(activityCopy.filters.typeLabel), {
        target: { value: "swap" },
      });
      expect(current()).toBe("1");
    });

    it("keeps the statement covering every filtered entry, not only the page shown", () => {
      ready(many(23));
      render(<ActivityPage />);
      fireEvent.click(pages().getByRole("button", { name: activityCopy.pages.page(3) }));
      expect(state.statementEntries).toBe(23);
      expect(screen.getByText(activityCopy.count(23))).toBeInTheDocument();
    });
  });

  it("lines every heading up with its column using one grid for the head and the rows", () => {
    ready([swapEntry, sendEntry]);
    render(<ActivityPage />);
    const head = screen
      .getAllByText(activityCopy.columns.time)
      .map((cell) => cell.parentElement)
      .find((parent) => parent?.getAttribute("aria-hidden") === "true");
    if (!head) throw new Error("Heading row missing");
    const template = (element: Element) =>
      [...element.classList].filter((name) => name.includes("grid-cols-") || name.includes("px-4"));
    expect(template(head).length).toBeGreaterThan(0);
    expect([...head.children].map((cell) => cell.textContent)).toEqual([
      activityCopy.columns.time,
      activityCopy.columns.type,
      activityCopy.columns.amount,
      activityCopy.columns.address,
    ]);
    expect(head).toHaveClass("text-sm", "font-semibold");
    for (const line of screen.getAllByRole("button", {
      name: (name) => name.endsWith(activityCopy.openDetails("")),
    })) {
      expect(template(line)).toEqual(template(head));
      expect(line.children).toHaveLength(head.children.length);
    }
  });
});
