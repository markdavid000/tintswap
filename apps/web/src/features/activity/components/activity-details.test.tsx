import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import { findToken } from "@/config/tokens";
import { activityCopy } from "../copy";
import type { ActivityLine } from "../hooks/use-activity-lines";
import { describeItem } from "../lib/describe";
import type { ActivityItem } from "../types";
import { ActivityDetails } from "./activity-details";

const usdt = findToken("USDT");
const btc = findToken("BTC");
const bnb = findToken("BNB");
if (!usdt || !btc || !bnb || bnb.price.kind !== "pyth") throw new Error("Tokens missing");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const POOL = "0x2222222222222222222222222222222222222222";
const HASH = `0x${"a".repeat(64)}` as const;
const copy = activityCopy.details;

const state = vi.hoisted(() => ({
  receipt: {} as { data?: unknown; isError?: boolean; refetch?: () => void },
  hash: undefined as string | undefined,
  notify: { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn(), info: vi.fn() },
}));

vi.mock("wagmi", () => ({
  useTransactionReceipt: ({ hash }: { hash?: string }) => {
    state.hash = hash;
    return state.receipt;
  },
}));
vi.mock("@/lib/notify", () => ({ notify: state.notify }));

const prices = new Map([[bnb.price.priceId.toLowerCase(), 600_00000000n]]);

function line(item: ActivityItem, value: string | null = null): ActivityLine {
  return { item, view: describeItem(item), value: value ? { short: value, full: value } : null };
}

const swap = line({
  id: "swap",
  source: "app",
  hash: HASH,
  time: 1_800_000_000,
  entry: { kind: "swap", hash: HASH, time: 1_800_000_000, tokens: [usdt, btc] },
});

const sent = line(
  {
    id: "sent",
    source: "wallet",
    kind: "sent",
    hash: HASH,
    time: 1_800_000_000,
    asset: { kind: "coin" },
    amount: 10n ** 17n,
    counterparty: FRIEND,
  },
  "$60.00"
);

function show(shown: ActivityLine) {
  const onClose = vi.fn();
  render(
    <ActivityDetails line={shown} user={ME} prices={prices} currency="USD" onClose={onClose} />
  );
  return onClose;
}

describe("ActivityDetails", () => {
  beforeEach(() => {
    state.receipt = {};
    Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
  });

  it("shows the network fee from the receipt, valued in the local currency", () => {
    state.receipt = {
      data: { gasUsed: 21_000n, effectiveGasPrice: 10_000_000_000n, from: ME, to: POOL },
    };
    show(sent);
    expect(state.hash).toBe(HASH);
    expect(screen.getByRole("dialog", { name: activityCopy.kinds.sent })).toBeInTheDocument();
    expect(screen.getByText(copy.feeAmount("0.00021", "tBNB"))).toBeInTheDocument();
    expect(screen.getByText("$0.12")).toBeInTheDocument();
    expect(screen.getByText("-0.1 tBNB")).toBeInTheDocument();
    expect(screen.getByText("$60.00")).toBeInTheDocument();
    expect(screen.getByText(copy.networkName)).toBeInTheDocument();
    expect(screen.getByText("0x8B42…57f2")).toBeInTheDocument();
    expect(screen.getByText("0x300F…Ac77")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.seeReceipt })).toHaveAttribute(
      "href",
      `https://testnet.bscscan.com/tx/${HASH}`
    );
  });

  it("keeps hidden amounts hidden and shows who it went through once the receipt loads", () => {
    show(swap);
    expect(screen.getByText(sharedCopy.hiddenAmount)).toBeInTheDocument();
    expect(screen.queryByText(/\d+(\.\d+)? (USDT|BTC)/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(copy.feeLoading)).toBeInTheDocument();
  });

  it("offers a retry when the receipt cannot load", () => {
    const refetch = vi.fn();
    state.receipt = { isError: true, refetch };
    show(swap);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.feeFailed);
    fireEvent.click(screen.getByRole("button", { name: copy.retry }));
    expect(refetch).toHaveBeenCalled();
  });

  it("copies the receipt ID and addresses, and closes", async () => {
    const onClose = show(sent);
    fireEvent.click(screen.getByRole("button", { name: copy.more }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: copy.copyReceiptId }));
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(HASH);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: copy.copyAddress(copy.to) }));
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(FRIEND);
    fireEvent.click(screen.getByRole("button", { name: copy.close }));
    expect(onClose).toHaveBeenCalled();
  });
});
