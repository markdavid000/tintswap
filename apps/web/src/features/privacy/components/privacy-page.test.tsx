import { fireEvent, render, screen, within } from "@testing-library/react";
import { pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import type { BalanceCodes } from "@/hooks/use-balance-codes";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import type { WalletState } from "@/hooks/use-wallet";
import { privacyCopy } from "../copy";
import { PrivacyPage } from "./privacy-page";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const CODE = `0x30be${"0".repeat(52)}0500` as const;
const NOW = 1_800_000_000;

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  codes: { status: "none" } as BalanceCodes,
  hidden: { status: "none" } as HiddenBalances,
  activity: { status: "loading" } as RecentActivity,
  switchNetwork: vi.fn(),
  codesFor: undefined as string | null | undefined,
}));

vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [],
    connecting: false,
    connect: vi.fn(),
    switchNetwork: state.switchNetwork,
  }),
}));
vi.mock("@/hooks/use-balance-codes", () => ({
  useBalanceCodes: (account: string | null) => {
    state.codesFor = account;
    return state.codes;
  },
}));
vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => state.hidden }));
vi.mock("@/hooks/use-recent-activity", () => ({ useRecentActivity: () => state.activity }));

const openTab = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));

describe("PrivacyPage", () => {
  beforeEach(() => {
    state.wallet = { status: "connected", address: ME };
    state.codes = { status: "ready", held: [{ token: usdt, code: CODE }] };
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal: vi.fn(), revealing: false };
    state.activity = { status: "ready", checkedAt: NOW, entries: [] };
  });

  it("opens on balances, with three tabs", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("radio", { name: privacyCopy.tabs.balances })).toBeChecked();
    expect(screen.getByRole("region", { name: privacyCopy.tabs.balances })).toBeInTheDocument();
    openTab(privacyCopy.tabs.activity);
    expect(screen.getByRole("region", { name: privacyCopy.tabs.activity })).toBeInTheDocument();
    openTab(privacyCopy.tabs.who);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: privacyCopy.tabs.balances })
    ).not.toBeInTheDocument();
  });

  it("holds the page while the wallet comes back after a reload, without asking to connect", () => {
    state.wallet = { status: "loading" };
    render(<PrivacyPage />);
    expect(screen.queryByText(privacyCopy.connectTitle)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: privacyCopy.connect })).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: sharedCopy.wallet.checking })).toBeInTheDocument();
  });

  it("asks for a wallet first, and still explains who sees what", () => {
    state.wallet = { status: "disconnected" };
    render(<PrivacyPage />);
    expect(screen.getByText(privacyCopy.connectTitle)).toBeInTheDocument();
    expect(state.codesFor).toBeNull();
    openTab(privacyCopy.tabs.activity);
    expect(screen.getByText(privacyCopy.connectTitle)).toBeInTheDocument();
    openTab(privacyCopy.tabs.who);
    expect(screen.queryByText(privacyCopy.connectTitle)).not.toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("offers a network switch on the wrong network", () => {
    state.wallet = { status: "wrong-network", address: ME };
    render(<PrivacyPage />);
    fireEvent.click(screen.getByRole("button", { name: privacyCopy.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });

  it("shows the unreadable code everyone else sees beside a reveal for you", () => {
    const reveal = vi.fn();
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal, revealing: false };
    render(<PrivacyPage />);
    const code = screen.getByLabelText(privacyCopy.balances.codeLabel("USDT"));
    expect(code).toHaveTextContent("0x30be…0500");
    fireEvent.click(screen.getByRole("button", { name: privacyCopy.balances.reveal }));
    expect(reveal).toHaveBeenCalled();
  });

  it("shows a busy reveal and a retry when revealing fails", () => {
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal: vi.fn(), revealing: true };
    const { unmount } = render(<PrivacyPage />);
    expect(screen.getByRole("button", { name: privacyCopy.balances.revealing })).toBeDisabled();
    unmount();
    const retry = vi.fn();
    state.hidden = { status: "failed", retry };
    render(<PrivacyPage />);
    fireEvent.click(screen.getByRole("button", { name: privacyCopy.balances.retry }));
    expect(retry).toHaveBeenCalled();
  });

  it("shows your revealed amount shortened, with the full amount on hover, beside the code", () => {
    state.hidden = { status: "revealed", amounts: new Map([["USDT", 1_234_567_890_000n]]) };
    render(<PrivacyPage />);
    expect(screen.getByText("1.23M")).toBeInTheDocument();
    expect(screen.getByTitle("1,234,567.89 USDT")).toBeInTheDocument();
    expect(screen.getByLabelText(privacyCopy.balances.codeLabel("USDT"))).toBeInTheDocument();
  });

  it("shows loading, error and empty balance states", () => {
    state.codes = { status: "loading" };
    const { unmount } = render(<PrivacyPage />);
    expect(document.querySelector("[aria-busy]")).not.toBeNull();
    unmount();
    const retry = vi.fn();
    state.codes = { status: "failed", retry };
    const second = render(<PrivacyPage />);
    fireEvent.click(
      within(screen.getByText(privacyCopy.balances.failed)).getByRole("button", {
        name: privacyCopy.balances.retry,
      })
    );
    expect(retry).toHaveBeenCalled();
    second.unmount();
    state.codes = { status: "ready", held: [] };
    render(<PrivacyPage />);
    expect(screen.getByText(privacyCopy.balances.empty)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: sharedCopy.getTokens })).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("shows each action as everyone else sees it, with swap and send amounts hidden", () => {
    state.activity = {
      status: "ready",
      checkedAt: NOW,
      entries: [
        { kind: "swap", hash: pad("0x01"), time: NOW - 60, tokens: [usdt, btc] },
        {
          kind: "send",
          hash: pad("0x02"),
          time: NOW - 120,
          tokens: [usdt],
          amount: 7_000_000n,
          to: FRIEND,
        },
        { kind: "shield", hash: pad("0x03"), time: NOW - 180, tokens: [usdt], amount: 25_000_000n },
      ],
    };
    render(<PrivacyPage />);
    openTab(privacyCopy.tabs.activity);
    const tab = screen.getByRole("region", { name: privacyCopy.tabs.activity });
    expect(within(tab).getByText(privacyCopy.activity.everyone)).toBeInTheDocument();
    expect(within(tab).getByText(privacyCopy.activity.amountsHidden)).toBeInTheDocument();
    expect(within(tab).getByText(privacyCopy.activity.amountHidden)).toBeInTheDocument();
    expect(within(tab).getByText(privacyCopy.activity.sentTo("0x8B42…57f2"))).toBeInTheDocument();
    expect(within(tab).getByText("25 USDT")).toBeInTheDocument();
    expect(within(tab).queryByText(/7 USDT/)).not.toBeInTheDocument();
    expect(
      within(tab).getByRole("link", {
        name: new RegExp(privacyCopy.activity.hiddenLabel(privacyCopy.activity.amountsHidden)),
      })
    ).toHaveAttribute("href", expect.stringContaining(pad("0x01")));
  });

  it("offers all activity when there is more than fits", () => {
    state.activity = {
      status: "ready",
      checkedAt: NOW,
      entries: Array.from({ length: 9 }, (_, index) => ({
        kind: "swap" as const,
        hash: pad(`0x${(index + 1).toString(16)}`),
        time: NOW - index,
        tokens: [usdt, btc] as [typeof usdt, typeof btc],
      })),
    };
    render(<PrivacyPage />);
    openTab(privacyCopy.tabs.activity);
    expect(screen.getAllByText(privacyCopy.activity.amountsHidden)).toHaveLength(8);
    expect(screen.getByRole("link", { name: privacyCopy.activity.seeAll })).toHaveAttribute(
      "href",
      "/portfolio/activity"
    );
  });

  it("shows the activity's loading, empty and error states", () => {
    state.activity = { status: "loading" };
    const { unmount } = render(<PrivacyPage />);
    openTab(privacyCopy.tabs.activity);
    expect(
      screen.getByRole("region", { name: privacyCopy.tabs.activity }).querySelector("[aria-busy]")
    ).not.toBeNull();
    unmount();
    state.activity = { status: "ready", checkedAt: NOW, entries: [] };
    const empty = render(<PrivacyPage />);
    openTab(privacyCopy.tabs.activity);
    expect(screen.getByText(sharedCopy.activity.empty)).toBeInTheDocument();
    empty.unmount();
    const retry = vi.fn();
    state.activity = { status: "failed", retry };
    render(<PrivacyPage />);
    openTab(privacyCopy.tabs.activity);
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.activity.retry }));
    expect(retry).toHaveBeenCalled();
  });

  function marks(rowLabel: string) {
    const table = screen.getByRole("table");
    const row = within(table).getByRole("button", { name: privacyCopy.who.more(rowLabel) });
    const tr = row.closest("tr");
    if (!tr) throw new Error("Row missing");
    return within(tr)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
  }

  it("marks who sees each part, with only you and sharing for hidden amounts", () => {
    render(<PrivacyPage />);
    openTab(privacyCopy.tabs.who);
    const { sees, hidden, rows, columns } = privacyCopy.who;
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      privacyCopy.who.what,
      columns.you,
      columns.shared,
      columns.everyone,
    ]);
    for (const row of [rows.balance, rows.swap, rows.send, rows.limit, rows.plan]) {
      expect(marks(row.label)).toEqual([sees, sees, hidden]);
    }
    for (const row of [rows.tokens, rows.shield, rows.proof, rows.claims]) {
      expect(marks(row.label)).toEqual([sees, sees, sees]);
    }
    expect(screen.getByRole("link", { name: privacyCopy.who.manage })).toHaveAttribute(
      "href",
      "/sharing"
    );
  });

  it("keeps the sharing note behind the info button in the card header", async () => {
    render(<PrivacyPage />);
    openTab(privacyCopy.tabs.who);
    expect(screen.queryByText(privacyCopy.who.note)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: privacyCopy.who.about }));
    expect(await screen.findByText(privacyCopy.who.note)).toBeInTheDocument();
  });

  it("opens one row's detail at a time", () => {
    render(<PrivacyPage />);
    openTab(privacyCopy.tabs.who);
    const { rows } = privacyCopy.who;
    const send = screen.getByRole("button", { name: privacyCopy.who.more(rows.send.label) });
    const detail = (label: string) => screen.getByText(label).closest("[data-state]");
    expect(send).toHaveAttribute("aria-expanded", "false");
    expect(detail(rows.send.detail)).toHaveAttribute("data-state", "closed");
    fireEvent.click(send);
    expect(send).toHaveAttribute("aria-expanded", "true");
    expect(detail(rows.send.detail)).toHaveAttribute("data-state", "open");
    fireEvent.click(screen.getByRole("button", { name: privacyCopy.who.more(rows.shield.label) }));
    expect(detail(rows.send.detail)).toHaveAttribute("data-state", "closed");
    expect(detail(rows.shield.detail)).toHaveAttribute("data-state", "open");
  });
});
