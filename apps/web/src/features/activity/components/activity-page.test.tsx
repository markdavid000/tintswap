import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import type { WalletState } from "@/hooks/use-wallet";
import { activityCopy } from "../copy";
import { ActivityPage } from "./activity-page";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const NOW = 1_800_000_000;

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  activity: { status: "loading" } as RecentActivity,
  switchNetwork: vi.fn(),
  user: undefined as string | null | undefined,
  hidden: { status: "none" } as HiddenBalances,
}));

vi.mock("@/hooks/use-hidden-balances", () => ({ useHiddenBalances: () => state.hidden }));

vi.mock("@/hooks/use-recent-activity", () => ({
  useRecentActivity: (user: string | null) => {
    state.user = user;
    return state.activity;
  },
}));
vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [],
    connecting: false,
    connect: vi.fn(),
    switching: false,
    switchNetwork: state.switchNetwork,
    disconnect: vi.fn(),
  }),
}));

describe("ActivityPage", () => {
  beforeEach(() => {
    state.wallet = { status: "connected", address: ME };
    state.activity = { status: "loading" };
    state.hidden = { status: "none" };
  });

  it("offers the statement once there is something to save, for what the filter shows", () => {
    const download = () => screen.getByRole("button", { name: activityCopy.statement.download });
    const { rerender } = render(<ActivityPage />);
    expect(download()).toBeDisabled();
    state.activity = {
      status: "ready",
      checkedAt: NOW,
      entries: [{ kind: "swap", hash: `0x${"1".repeat(64)}`, time: NOW - 60, tokens: [usdt, btc] }],
    };
    rerender(<ActivityPage />);
    expect(download()).toBeEnabled();
    expect(download()).toHaveAccessibleDescription(activityCopy.statement.hint);
    fireEvent.click(screen.getByRole("radio", { name: activityCopy.filters.send }));
    expect(download()).toBeDisabled();
    state.hidden = { status: "revealed", amounts: new Map([["USDT", 1n]]) };
    rerender(<ActivityPage />);
    expect(download()).toBeEnabled();
  });

  it("hides the statement button without a wallet", () => {
    state.wallet = { status: "disconnected" };
    render(<ActivityPage />);
    expect(
      screen.queryByRole("button", { name: activityCopy.statement.download })
    ).not.toBeInTheDocument();
  });

  it("asks for a wallet first and looks nothing up without one", () => {
    state.wallet = { status: "disconnected" };
    render(<ActivityPage />);
    expect(screen.getByText(activityCopy.connectTitle)).toBeInTheDocument();
    expect(state.user).toBeNull();
  });

  it("shows loading, then every entry grouped by day, and filters by kind", () => {
    const { rerender } = render(<ActivityPage />);
    expect(document.querySelector("[aria-busy]")).not.toBeNull();
    state.activity = {
      status: "ready",
      checkedAt: NOW,
      entries: [
        { kind: "swap", hash: `0x${"1".repeat(64)}`, time: NOW - 60, tokens: [usdt, btc] },
        {
          kind: "send",
          hash: `0x${"2".repeat(64)}`,
          time: NOW - 120,
          tokens: [usdt],
          amount: 5_000_000n,
          to: "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2",
        },
      ],
    };
    rerender(<ActivityPage />);
    expect(screen.getByText(activityCopy.count(2))).toBeInTheDocument();
    expect(screen.getByRole("region", { name: activityCopy.today })).toBeInTheDocument();
    expect(screen.getByText(sharedCopy.activity.swap("USDT", "BTC"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: activityCopy.filters.send }));
    expect(screen.queryByText(sharedCopy.activity.swap("USDT", "BTC"))).not.toBeInTheDocument();
    expect(screen.getByText(sharedCopy.activity.send("USDT"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: activityCopy.filters.shield }));
    expect(screen.getByText(activityCopy.noneOfKind)).toBeInTheDocument();
  });

  it("points an empty wallet to the faucet", () => {
    state.activity = { status: "ready", checkedAt: NOW, entries: [] };
    render(<ActivityPage />);
    expect(screen.getByRole("link", { name: sharedCopy.getTokens })).toHaveAttribute(
      "href",
      "/faucet"
    );
  });

  it("offers a retry when it fails, and a switch on the wrong network", () => {
    const retry = vi.fn();
    state.activity = { status: "failed", retry };
    const { unmount } = render(<ActivityPage />);
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.activity.retry }));
    expect(retry).toHaveBeenCalled();
    unmount();
    state.wallet = { status: "wrong-network", address: ME };
    render(<ActivityPage />);
    fireEvent.click(screen.getByRole("button", { name: activityCopy.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });
});
