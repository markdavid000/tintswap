import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import { privacyCopy } from "../copy";
import { publicDetail } from "./public-detail";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const HASH = `0x${"1".repeat(64)}` as const;
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";

describe("publicDetail", () => {
  it("never shows a swap or send amount, only who and which tokens", () => {
    expect(publicDetail({ kind: "swap", hash: HASH, time: 1, tokens: [usdt, btc] })).toBe(
      privacyCopy.record.swap
    );
    const send = publicDetail({
      kind: "send",
      hash: HASH,
      time: 1,
      tokens: [usdt],
      amount: 5_000_000n,
      to: FRIEND,
    });
    expect(send).toBe(privacyCopy.record.send("0x8B42…57f2"));
  });

  it("shows shield, unshield, claim and test BNB amounts, because those are public", () => {
    expect(
      publicDetail({ kind: "shield", hash: HASH, time: 1, tokens: [usdt], amount: 25_000_000n })
    ).toBe(privacyCopy.record.shield("25", "USDT"));
    expect(
      publicDetail({ kind: "unshield", hash: HASH, time: 1, tokens: [usdt], amount: 1_500_000n })
    ).toBe(privacyCopy.record.shield("1.5", "USDT"));
    expect(
      publicDetail({ kind: "claim", hash: HASH, time: 1, hidden: true, tokens: [usdt, btc] })
    ).toBe(privacyCopy.record.claim("USDT, BTC"));
    expect(publicDetail({ kind: "bnb", hash: HASH, time: 1, amount: 10n ** 16n })).toBe(
      privacyCopy.record.bnb("0.01")
    );
  });

  it("shows the amount a balance proof asked about, never the balance", () => {
    expect(
      publicDetail({
        kind: "proof",
        hash: HASH,
        time: 1,
        tokens: [usdt],
        threshold: 1_000_000_000n,
        proofId: 1n,
      })
    ).toBe(privacyCopy.record.proof("1,000", "USDT"));
  });
});
