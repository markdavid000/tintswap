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

describe("PrivacyPage", () => {
  beforeEach(() => {
    state.wallet = { status: "connected", address: ME };
    state.codes = { status: "ready", held: [{ token: usdt, code: CODE }] };
    state.hidden = { status: "sealed", held: new Set(["USDT"]), reveal: vi.fn(), revealing: false };
    state.activity = { status: "ready", checkedAt: NOW, entries: [] };
  });

  it("asks for a wallet first, and still explains who can see what", () => {
    state.wallet = { status: "disconnected" };
    render(<PrivacyPage />);
    expect(screen.getByText(privacyCopy.connectTitle)).toBeInTheDocument();
    expect(state.codesFor).toBeNull();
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

  it("shows your revealed amount beside the code", () => {
    state.hidden = { status: "revealed", amounts: new Map([["USDT", 1_234_500_000n]]) };
    render(<PrivacyPage />);
    expect(screen.getByText("1,234.5")).toBeInTheDocument();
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
    expect(screen.getAllByRole("link", { name: sharedCopy.getTokens })[0]).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("lists the public record without swap or send amounts", () => {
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
      ],
    };
    render(<PrivacyPage />);
    const record = screen.getByRole("region", { name: privacyCopy.record.title });
    expect(within(record).getByText(privacyCopy.record.swap)).toBeInTheDocument();
    expect(within(record).getByText(privacyCopy.record.send("0x8B42…57f2"))).toBeInTheDocument();
    expect(within(record).queryByText(/7 USDT/)).not.toBeInTheDocument();
  });

  it("shows the record's loading and error states", () => {
    state.activity = { status: "loading" };
    const { unmount } = render(<PrivacyPage />);
    const record = screen.getByRole("region", { name: privacyCopy.record.title });
    expect(record.querySelector("[aria-busy]")).not.toBeNull();
    unmount();
    const retry = vi.fn();
    state.activity = { status: "failed", retry };
    render(<PrivacyPage />);
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.activity.retry }));
    expect(retry).toHaveBeenCalled();
  });

  it("marks who can see each part, with only you and sharing for hidden amounts", () => {
    render(<PrivacyPage />);
    const table = screen.getByRole("table");
    const balance = within(table).getByRole("row", {
      name: new RegExp(privacyCopy.table.rows.balance),
    });
    const cells = within(balance).getAllByRole("cell");
    expect(cells.map((cell) => cell.textContent)).toEqual([
      privacyCopy.table.sees,
      privacyCopy.table.hidden,
      privacyCopy.table.hidden,
      privacyCopy.table.sees,
    ]);
    const send = within(table).getByRole("row", {
      name: new RegExp(privacyCopy.table.rows.sendAmount),
    });
    expect(
      within(send)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    ).toEqual([
      privacyCopy.table.sees,
      privacyCopy.table.sees,
      privacyCopy.table.hidden,
      privacyCopy.table.sees,
    ]);
    const shield = within(table).getByRole("row", {
      name: new RegExp(privacyCopy.table.rows.shieldAmount),
    });
    expect(
      within(shield)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    ).toEqual(Array(4).fill(privacyCopy.table.sees));
  });
});
