import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import { privacyCopy } from "../copy";
import { publicView } from "./public-view";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const HASH = `0x${"1".repeat(64)}` as const;
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const copy = privacyCopy.activity;

describe("publicView", () => {
  it("hides swap, order, plan and send amounts, showing only who", () => {
    expect(publicView({ kind: "swap", hash: HASH, time: 1, tokens: [usdt, btc] })).toEqual({
      hidden: true,
      label: copy.amountsHidden,
      full: copy.amountsHidden,
      note: null,
    });
    expect(
      publicView({ kind: "limit", step: "placed", hash: HASH, time: 1, tokens: [usdt, btc] }).hidden
    ).toBe(true);
    expect(
      publicView({ kind: "plan", step: "ran", hash: HASH, time: 1, tokens: [usdt, btc] }).hidden
    ).toBe(true);
    const send = publicView({
      kind: "send",
      hash: HASH,
      time: 1,
      tokens: [usdt],
      amount: 5_000_000n,
      to: FRIEND,
    });
    expect(send).toEqual({
      hidden: true,
      label: copy.amountHidden,
      full: copy.amountHidden,
      note: copy.sentTo("0x8B42…57f2"),
    });
  });

  it("shows shield, unshield, claim and test BNB amounts, shortened, because those are public", () => {
    expect(
      publicView({
        kind: "shield",
        hash: HASH,
        time: 1,
        tokens: [usdt],
        amount: 2_500_000_000_000n,
      })
    ).toEqual({ hidden: false, label: "2.5M USDT", full: "2,500,000 USDT", note: null });
    expect(
      publicView({ kind: "unshield", hash: HASH, time: 1, tokens: [usdt], amount: 1_500_000n })
        .label
    ).toBe("1.5 USDT");
    expect(
      publicView({ kind: "claim", hash: HASH, time: 1, hidden: true, tokens: [usdt, btc] })
    ).toEqual({
      hidden: false,
      label: copy.fixedAmounts,
      full: copy.fixedAmounts,
      note: "USDT, BTC",
    });
    expect(publicView({ kind: "bnb", hash: HASH, time: 1, amount: 10n ** 16n }).label).toBe(
      "0.01 tBNB"
    );
  });

  it("shows the amount a balance proof asked about, never the balance", () => {
    expect(
      publicView({
        kind: "proof",
        hash: HASH,
        time: 1,
        tokens: [usdt],
        threshold: 1_000_000_000n,
        proofId: 1n,
      })
    ).toEqual({
      hidden: true,
      label: copy.balanceHidden,
      full: copy.balanceHidden,
      note: copy.asked("1K", "USDT"),
    });
  });
});
