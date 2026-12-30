import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { explorerReceiptUrl } from "@/config/chain";
import { findToken } from "@/config/tokens";
import type { Activity } from "@/lib/activity";
import { ActivityRow } from "./activity-row";
import { sharedCopy } from "./copy";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens are missing.");

const HASH = `0x${"7".repeat(64)}` as const;

describe("ActivityRow", () => {
  it("shows a balance proof with the amount proved and its receipt", () => {
    render(
      <ul>
        <ActivityRow
          entry={{
            kind: "proof",
            hash: HASH,
            time: 1_000,
            tokens: [usdt],
            threshold: 250_000_000n,
            proofId: 4n,
          }}
          now={1_010}
        />
      </ul>
    );
    expect(screen.getByText(sharedCopy.activity.proof("USDT"))).toBeInTheDocument();
    expect(screen.getByText(sharedCopy.activity.proofDetail("250", "USDT"))).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", explorerReceiptUrl(HASH));
  });
});

function show(entry: Activity) {
  render(
    <ul>
      <ActivityRow entry={entry} now={entry.time} />
    </ul>
  );
}

describe("ActivityRow for limit orders and scheduled buys", () => {
  it.each([
    ["placed", sharedCopy.activity.limit.placed("USDT", "BTC")],
    ["tried", sharedCopy.activity.limit.tried("USDT", "BTC")],
    ["cancelled", sharedCopy.activity.limit.cancelled("USDT", "BTC")],
  ] as const)("words a %s limit order with hidden amounts", (step, title) => {
    show({ kind: "limit", step, hash: HASH, time: 100, tokens: [usdt, btc] });
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(sharedCopy.activity.swapDetail)).toBeInTheDocument();
  });

  it.each([
    ["created", sharedCopy.activity.plan.created("USDT", "BTC")],
    ["ran", sharedCopy.activity.plan.ran("USDT", "BTC")],
    ["cancelled", sharedCopy.activity.plan.cancelled("USDT", "BTC")],
  ] as const)("words a %s scheduled buy", (step, title) => {
    show({ kind: "plan", step, hash: HASH, time: 100, tokens: [usdt, btc] });
    expect(screen.getByText(title)).toBeInTheDocument();
  });
});
