import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import type { BalanceCodes } from "@/hooks/use-balance-codes";
import type { WalletState } from "@/hooks/use-wallet";
import { sharingCopy } from "../copy";
import { sharedListKey } from "../lib/shared-store";
import { SharingPage } from "./sharing-page";

const usdt = findToken("USDT");
if (!usdt) throw new Error("USDT missing");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
const ACCOUNTANT = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const;
const CODE = `0x${"aa".repeat(32)}` as const;

const state = vi.hoisted(() => ({
  wallet: { status: "disconnected" } as WalletState,
  switchNetwork: vi.fn(),
  delegate: vi.fn(),
  revoke: vi.fn(),
  reveal: vi.fn(),
  status: { isActive: true, expiryTimestamp: 1_900_000_000n } as
    undefined | { isActive: boolean; expiryTimestamp: bigint },
  codes: { status: "none" } as BalanceCodes,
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
vi.mock("@/hooks/use-zama", () => ({
  useDelegateDecryption: () => ({ mutateAsync: state.delegate }),
  useRevokeDelegation: () => ({ mutateAsync: state.revoke }),
  useDelegationStatus: () => ({ data: state.status, isError: false, refetch: vi.fn() }),
  useDelegatedDecryptValues: () => ({ mutateAsync: state.reveal }),
}));
vi.mock("@/hooks/use-balance-codes", () => ({ useBalanceCodes: () => state.codes }));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

describe("SharingPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    state.wallet = { status: "connected", address: ME };
    state.status = { isActive: true, expiryTimestamp: 1_900_000_000n };
    state.codes = { status: "none" };
    state.delegate.mockReset().mockResolvedValue({ txHash: "0x01", receipt: {} });
    state.revoke.mockReset().mockResolvedValue({ txHash: "0x02", receipt: {} });
    state.reveal.mockReset();
  });

  it("holds the page while the wallet comes back after a reload, without asking to connect", () => {
    state.wallet = { status: "loading" };
    render(<SharingPage />);
    expect(screen.queryByText(sharingCopy.connectTitle)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: sharingCopy.connect })).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: sharedCopy.wallet.checking })).toBeInTheDocument();
  });

  it("asks for a wallet, or the right network, first", () => {
    state.wallet = { status: "disconnected" };
    const { unmount } = render(<SharingPage />);
    expect(screen.getByText(sharingCopy.connectTitle)).toBeInTheDocument();
    unmount();
    state.wallet = { status: "wrong-network", address: ME };
    render(<SharingPage />);
    fireEvent.click(screen.getByRole("button", { name: sharingCopy.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });

  it("opens on one clear share action, with what was shared with me on a second tab", () => {
    render(<SharingPage />);
    expect(screen.getByRole("radio", { name: sharingCopy.tabs.give })).toBeChecked();
    const form = screen.getByRole("region", { name: sharingCopy.give.title });
    expect(within(form).getByRole("button", { name: sharingCopy.give.about })).toBeInTheDocument();
    expect(within(form).queryByText(sharingCopy.give.note)).not.toBeInTheDocument();
    expect(
      within(form).getByRole("radio", { name: sharingCopy.give.durations.month })
    ).toBeChecked();
    expect(screen.getByRole("region", { name: sharingCopy.give.listTitle })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: sharingCopy.tabs.received }));
    expect(screen.getByRole("region", { name: sharingCopy.received.title })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: sharingCopy.give.title })).not.toBeInTheDocument();
  });

  it("guides the address, shares for the chosen time and lists the wallet", async () => {
    render(<SharingPage />);
    expect(screen.getByText(sharingCopy.give.listEmpty)).toBeInTheDocument();
    const field = screen.getByLabelText(sharingCopy.give.addressLabel);
    expect(
      screen.getByRole("button", { name: sharingCopy.give.button.enterAddress })
    ).toBeDisabled();
    fireEvent.change(field, { target: { value: "0x12" } });
    expect(screen.getByRole("button", { name: sharingCopy.give.button.badAddress })).toBeDisabled();
    fireEvent.change(field, { target: { value: ME } });
    expect(screen.getByRole("button", { name: sharingCopy.give.button.self })).toBeDisabled();
    fireEvent.change(field, { target: { value: ACCOUNTANT } });
    fireEvent.click(screen.getByRole("radio", { name: sharingCopy.give.durations.year }));
    fireEvent.click(screen.getByRole("button", { name: sharingCopy.give.button.share }));
    expect(state.delegate).not.toHaveBeenCalled();
    const year = sharingCopy.give.durations.year;
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: sharingCopy.give.confirm.share(year) }))
    );
    expect(state.delegate).toHaveBeenCalledWith(
      expect.objectContaining({ delegateAddress: ACCOUNTANT })
    );
    expect(window.localStorage.getItem(sharedListKey(ME))).toBe(ACCOUNTANT);
    const list = screen.getByRole("region", { name: sharingCopy.give.listTitle });
    expect(within(list).getByText("0x8B42…57f2")).toBeInTheDocument();
    expect(within(list).getByText(/^Until /)).toBeInTheDocument();
  });

  it("warns, before sharing, that the wallet can reveal everything and seen things stay seen", () => {
    render(<SharingPage />);
    fireEvent.change(screen.getByLabelText(sharingCopy.give.addressLabel), {
      target: { value: ACCOUNTANT },
    });
    fireEvent.click(screen.getByRole("button", { name: sharingCopy.give.button.share }));
    const dialog = screen.getByRole("dialog", { name: sharingCopy.give.confirm.title });
    const month = sharingCopy.give.durations.month;
    expect(
      within(dialog).getByText(sharingCopy.give.confirm.reveal("0x8B42…57f2", month))
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/balances, orders, scheduled buys and swap results/)
    ).toBeInTheDocument();
    expect(within(dialog).getByText(sharingCopy.give.confirm.cannotMove)).toBeInTheDocument();
    expect(within(dialog).getByText(sharingCopy.give.confirm.cannotUndo)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: sharingCopy.give.confirm.cancel }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(state.delegate).not.toHaveBeenCalled();
    expect(screen.getByLabelText(sharingCopy.give.addressLabel)).toHaveValue(ACCOUNTANT);
  });

  it("explains what sharing reveals behind the info button", () => {
    render(<SharingPage />);
    fireEvent.click(screen.getByRole("button", { name: sharingCopy.give.about }));
    expect(screen.getByText(sharingCopy.give.note)).toBeInTheDocument();
    expect(sharingCopy.give.note).toMatch(/balances, orders, scheduled buys and swap results/);
    expect(sharingCopy.give.note).toMatch(/can't undo what they already saw/);
  });

  it("removes access from the list", async () => {
    window.localStorage.setItem(sharedListKey(ME), ACCOUNTANT);
    render(<SharingPage />);
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: sharingCopy.access.remove }))
    );
    expect(state.revoke).toHaveBeenCalledWith({ delegateAddress: ACCOUNTANT });
    expect(screen.getByText(sharingCopy.give.listEmpty)).toBeInTheDocument();
  });

  it("lets an ended access be dropped from the list without a confirmation", () => {
    window.localStorage.setItem(sharedListKey(ME), ACCOUNTANT);
    state.status = { isActive: false, expiryTimestamp: 1_700_000_000n };
    render(<SharingPage />);
    expect(screen.getByText(/^Ended /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: sharingCopy.access.forget }));
    expect(state.revoke).not.toHaveBeenCalled();
    expect(screen.getByText(sharingCopy.give.listEmpty)).toBeInTheDocument();
  });

  it("reveals balances another wallet shared with you", async () => {
    state.codes = { status: "ready", held: [{ token: usdt, code: CODE }] };
    state.reveal.mockResolvedValue({ [CODE]: 42_500_000n });
    render(<SharingPage />);
    fireEvent.click(screen.getByRole("radio", { name: sharingCopy.tabs.received }));
    fireEvent.change(screen.getByLabelText(sharingCopy.received.addressLabel), {
      target: { value: ACCOUNTANT },
    });
    expect(screen.getByText(/They shared with you until/)).toBeInTheDocument();
    expect(screen.getByText(sharedCopy.hiddenAmount)).toBeInTheDocument();
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: sharingCopy.received.button.reveal }))
    );
    expect(screen.getByText("42.5")).toBeInTheDocument();
  });

  it("says when a wallet has not shared with you", () => {
    state.status = { isActive: false, expiryTimestamp: 0n };
    render(<SharingPage />);
    fireEvent.click(screen.getByRole("radio", { name: sharingCopy.tabs.received }));
    fireEvent.change(screen.getByLabelText(sharingCopy.received.addressLabel), {
      target: { value: ACCOUNTANT },
    });
    expect(screen.getByText(sharingCopy.received.noAccess)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: sharingCopy.received.button.noAccess })
    ).toBeDisabled();
  });

  it("shortens a large shared balance, keeping the full amount on hover", async () => {
    state.codes = { status: "ready", held: [{ token: usdt, code: CODE }] };
    state.reveal.mockResolvedValue({ [CODE]: 1_500_000_000_000n });
    render(<SharingPage />);
    fireEvent.click(screen.getByRole("radio", { name: sharingCopy.tabs.received }));
    fireEvent.change(screen.getByLabelText(sharingCopy.received.addressLabel), {
      target: { value: ACCOUNTANT },
    });
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: sharingCopy.received.button.reveal }))
    );
    expect(screen.getByText("1.5M")).toBeInTheDocument();
    expect(screen.getByTitle("1,500,000")).toBeInTheDocument();
  });

  it("says when a wallet holds no hidden tokens", () => {
    state.codes = { status: "ready", held: [] };
    render(<SharingPage />);
    fireEvent.click(screen.getByRole("radio", { name: sharingCopy.tabs.received }));
    fireEvent.change(screen.getByLabelText(sharingCopy.received.addressLabel), {
      target: { value: ACCOUNTANT },
    });
    expect(screen.getByText(sharingCopy.received.holdsNothing)).toBeInTheDocument();
  });
});
