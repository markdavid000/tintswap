import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENCY_KEY } from "@/config/currency";
import { sharedCopy } from "@/components/shared/copy";
import { layoutCopy } from "./copy";
import type { WalletView } from "./use-wallet-menu";
import { WalletPanel } from "./wallet-panel";
import { findToken } from "@/config/tokens";
import type { RecentActivity } from "@/hooks/use-recent-activity";

const ADDRESS = "0x300F00000000000000000000000000000000Ac77";

const permit = vi.hoisted(() => ({
  value: { status: "granted", grant: vi.fn(), granting: false, hide: vi.fn(), retry: vi.fn() } as {
    status: string;
    grant: () => void;
    granting: boolean;
    hide: () => void;
    retry: () => void;
  },
}));

vi.mock("@/hooks/use-reveal-permit", () => ({ useRevealPermit: () => permit.value }));

const activity = vi.hoisted(() => ({
  value: { status: "ready", entries: [], checkedAt: 10_000 } as RecentActivity,
}));

vi.mock("@/hooks/use-recent-activity", () => ({ useRecentActivity: () => activity.value }));

interface HarnessProps {
  onCopy: () => void;
  onDisconnect: () => void;
  onNavigate?: () => void;
  guest?: { forgetting: boolean; onForget: () => void } | null;
}

function Harness(props: HarnessProps) {
  const [view, setView] = useState<WalletView>("home");
  const [open, setOpen] = useState(false);
  return (
    <WalletPanel
      address={ADDRESS}
      activeWallet={null}
      guest={props.guest ?? null}
      view={view}
      onView={setView}
      power={{ open, setOpen, hold: () => setOpen(true), release: vi.fn() }}
      onCopy={props.onCopy}
      onSwitchWallet={vi.fn()}
      onDisconnect={props.onDisconnect}
      onNavigate={props.onNavigate ?? vi.fn()}
    />
  );
}

describe("WalletPanel", () => {
  beforeEach(() => {
    activity.value = { status: "ready", entries: [], checkedAt: 10_000 };
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("shows test mode, the address and the main actions", () => {
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    expect(screen.getByText(layoutCopy.testnet)).toBeInTheDocument();
    expect(screen.getByText("0x300F…Ac77")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: layoutCopy.receive })).toBeEnabled();
    expect(screen.getByRole("link", { name: layoutCopy.send })).toHaveAttribute("href", "/send");
    expect(screen.getByRole("link", { name: layoutCopy.shield })).toHaveAttribute(
      "href",
      "/shield"
    );
    expect(screen.getByRole("region", { name: layoutCopy.recentActivity })).toHaveTextContent(
      sharedCopy.activity.empty
    );
  });

  it("shows the latest five entries with a link to see all", () => {
    activity.value = {
      status: "ready",
      checkedAt: 10_000,
      entries: Array.from({ length: 7 }, (_, index) => ({
        kind: "bnb" as const,
        hash: `0x${String(index).repeat(64)}` as const,
        time: 9_000 - index,
        amount: 10n ** 16n,
      })),
    };
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    expect(screen.getAllByRole("link", { name: new RegExp(sharedCopy.activity.bnb) })).toHaveLength(
      5
    );
    expect(screen.getByRole("link", { name: layoutCopy.seeAll })).toHaveAttribute(
      "href",
      "/portfolio/activity"
    );
  });

  it("closes the panel when you go to send or shield", () => {
    const onNavigate = vi.fn();
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} onNavigate={onNavigate} />);
    const shield = screen.getByRole("link", { name: layoutCopy.shield });
    shield.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(shield);
    expect(onNavigate).toHaveBeenCalledOnce();
  });

  it("hides revealed balances again from settings, and reveals hidden ones", () => {
    const hide = vi.fn();
    permit.value = { status: "granted", grant: vi.fn(), granting: false, hide, retry: vi.fn() };
    const { unmount } = render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.settings }));
    expect(screen.getByText(layoutCopy.balances)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.hideBalances }));
    expect(hide).toHaveBeenCalledOnce();
    unmount();
    const grant = vi.fn();
    permit.value = { status: "needed", grant, granting: false, hide: vi.fn(), retry: vi.fn() };
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.settings }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.revealBalances }));
    expect(grant).toHaveBeenCalledOnce();
  });

  it("changes the theme and the local currency in settings", () => {
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.settings }));
    fireEvent.click(screen.getByRole("radio", { name: layoutCopy.themeDark }));
    expect(screen.getByRole("radio", { name: layoutCopy.themeDark })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: layoutCopy.currencyNames.EUR }));
    expect(window.localStorage.getItem(CURRENCY_KEY)).toBe("EUR");
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.back }));
    expect(screen.getByRole("button", { name: layoutCopy.receive })).toBeInTheDocument();
  });

  it("copies the address and disconnects from the power menu", () => {
    const onCopy = vi.fn();
    const onDisconnect = vi.fn();
    render(<Harness onCopy={onCopy} onDisconnect={onDisconnect} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.copyAddress }));
    expect(onCopy).toHaveBeenCalledTimes(1);
    fireEvent.pointerEnter(screen.getByRole("button", { name: layoutCopy.walletOptions }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.disconnect }));
    expect(onDisconnect).toHaveBeenCalled();
  });

  it("lists recent swaps, claims and free test BNB with links to their receipts", () => {
    const usdt = findToken("USDT");
    const btc = findToken("BTC");
    if (!usdt || !btc) throw new Error("tokens missing");
    const hash = `0x${"a".repeat(64)}` as const;
    activity.value = {
      status: "ready",
      checkedAt: 10_000,
      entries: [
        { kind: "swap", hash, time: 9_970, tokens: [usdt, btc] },
        {
          kind: "claim",
          hash: `0x${"b".repeat(64)}`,
          time: 9_000,
          hidden: true,
          tokens: [usdt, btc, usdt, btc],
        },
        { kind: "bnb", hash: `0x${"c".repeat(64)}`, time: 2_000, amount: 5n * 10n ** 15n },
      ],
    };
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    const swap = screen.getByRole("link", {
      name: new RegExp(sharedCopy.activity.swap(usdt.symbol, btc.symbol)),
    });
    expect(swap).toHaveAttribute("href", `https://testnet.bscscan.com/tx/${hash}`);
    expect(swap).toHaveTextContent(sharedCopy.activity.swapDetail);
    expect(swap).toHaveTextContent(sharedCopy.activity.justNow);
    expect(
      screen.getByRole("link", { name: new RegExp(sharedCopy.activity.hiddenClaim) })
    ).toHaveTextContent(sharedCopy.activity.more(1));
    expect(
      screen.getByRole("link", { name: new RegExp(sharedCopy.activity.bnb) })
    ).toHaveTextContent("0.005 tBNB");
  });

  it("shows loading, then lets me retry when activity fails", () => {
    activity.value = { status: "loading" };
    const { unmount } = render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    expect(
      screen.getByRole("region", { name: layoutCopy.recentActivity }).querySelector("[aria-busy]")
    ).not.toBeNull();
    unmount();
    const retry = vi.fn();
    activity.value = { status: "failed", retry };
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(sharedCopy.activity.failed);
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.activity.retry }));
    expect(retry).toHaveBeenCalled();
  });

  it("offers no forget option for a real wallet", () => {
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    expect(screen.queryByText(layoutCopy.guestLabel)).toBeNull();
    fireEvent.pointerEnter(screen.getByRole("button", { name: layoutCopy.walletOptions }));
    expect(screen.getByRole("button", { name: layoutCopy.disconnect })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: layoutCopy.forgetGuest })).toBeNull();
  });

  it("forgets a test account only after the warning is confirmed", () => {
    const onForget = vi.fn();
    render(
      <Harness onCopy={vi.fn()} onDisconnect={vi.fn()} guest={{ forgetting: false, onForget }} />
    );
    expect(screen.getByText(layoutCopy.guestLabel)).toBeInTheDocument();
    fireEvent.pointerEnter(screen.getByRole("button", { name: layoutCopy.walletOptions }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.forgetGuest }));
    expect(onForget).not.toHaveBeenCalled();
    expect(screen.getByText(layoutCopy.forgetWarning)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.keepGuest }));
    expect(screen.queryByText(layoutCopy.forgetWarning)).toBeNull();
    expect(onForget).not.toHaveBeenCalled();
    fireEvent.pointerEnter(screen.getByRole("button", { name: layoutCopy.walletOptions }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.forgetGuest }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.forgetConfirm }));
    expect(onForget).toHaveBeenCalledOnce();
  });

  it("holds the confirm button while forgetting", () => {
    render(
      <Harness
        onCopy={vi.fn()}
        onDisconnect={vi.fn()}
        guest={{ forgetting: true, onForget: vi.fn() }}
      />
    );
    fireEvent.pointerEnter(screen.getByRole("button", { name: layoutCopy.walletOptions }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.forgetGuest }));
    expect(screen.getByRole("button", { name: layoutCopy.forgetConfirm })).toBeDisabled();
  });
});
