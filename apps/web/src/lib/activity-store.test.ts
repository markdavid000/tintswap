import { beforeEach, describe, expect, it } from "vitest";
import { appTokens, findToken } from "@/config/tokens";
import { loadActivity, saveActivity } from "./activity-store";

const USER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const btc = findToken("BTC");
const usdt = findToken("USDT");
if (!btc || !usdt) throw new Error("Tokens are missing.");

describe("activity store", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps shields, unshields and swaps across reloads, newest first", () => {
    saveActivity(
      USER,
      { kind: "swap", hash: `0x${"1".repeat(64)}`, time: 10, tokens: [usdt, btc] },
      appTokens
    );
    saveActivity(
      USER,
      { kind: "shield", hash: `0x${"2".repeat(64)}`, time: 20, tokens: [btc], amount: 150n },
      appTokens
    );
    saveActivity(
      USER,
      { kind: "unshield", hash: `0x${"3".repeat(64)}`, time: 30, tokens: [usdt], amount: 7n },
      appTokens
    );
    expect(loadActivity(USER, appTokens).map((entry) => entry.kind)).toEqual([
      "unshield",
      "shield",
      "swap",
    ]);
    expect(loadActivity(USER, appTokens)[1]).toEqual({
      kind: "shield",
      hash: `0x${"2".repeat(64)}`,
      time: 20,
      tokens: [btc],
      amount: 150n,
    });
  });

  it("keeps a send with its amount and who it went to", () => {
    const to = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const;
    const entry = {
      kind: "send" as const,
      hash: `0x${"4".repeat(64)}` as const,
      time: 40,
      tokens: [usdt] as [typeof usdt],
      amount: 9n,
      to,
    };
    saveActivity(USER, entry, appTokens);
    expect(loadActivity(USER, appTokens)).toEqual([entry]);
  });

  it("keeps a balance proof with its amount and number", () => {
    const entry = {
      kind: "proof" as const,
      hash: `0x${"5".repeat(64)}` as const,
      time: 50,
      tokens: [usdt] as [typeof usdt],
      threshold: 1_000_000_000n,
      proofId: 12n,
    };
    saveActivity(USER, entry, appTokens);
    expect(loadActivity(USER, appTokens)).toEqual([entry]);
  });

  it("drops a balance proof without a readable number", () => {
    window.localStorage.setItem(
      `tintswap:activity:${USER.toLowerCase()}`,
      JSON.stringify([
        { kind: "proof", hash: `0x${"5".repeat(64)}`, time: 1, tokens: ["USDT"], amount: "1" },
        {
          kind: "proof",
          hash: `0x${"6".repeat(64)}`,
          time: 1,
          tokens: ["USDT"],
          amount: "1",
          proofId: "x",
        },
      ])
    );
    expect(loadActivity(USER, appTokens)).toEqual([]);
  });

  it("drops entries it can't read", () => {
    window.localStorage.setItem(
      `tintswap:activity:${USER.toLowerCase()}`,
      JSON.stringify([
        { kind: "shield", hash: `0x${"2".repeat(64)}`, time: 1, tokens: ["BTC"], amount: "x" },
      ])
    );
    expect(loadActivity(USER, appTokens)).toEqual([]);
  });

  it("keeps limit order and scheduled buy steps", () => {
    saveActivity(
      USER,
      { kind: "limit", step: "placed", hash: `0x${"5".repeat(64)}`, time: 50, tokens: [usdt, btc] },
      appTokens
    );
    saveActivity(
      USER,
      { kind: "plan", step: "ran", hash: `0x${"6".repeat(64)}`, time: 60, tokens: [usdt, btc] },
      appTokens
    );
    expect(loadActivity(USER, appTokens)).toEqual([
      { kind: "plan", step: "ran", hash: `0x${"6".repeat(64)}`, time: 60, tokens: [usdt, btc] },
      { kind: "limit", step: "placed", hash: `0x${"5".repeat(64)}`, time: 50, tokens: [usdt, btc] },
    ]);
  });

  it("drops a limit or plan entry with an unknown step", () => {
    window.localStorage.setItem(
      `tintswap:activity:${USER.toLowerCase()}`,
      JSON.stringify([
        {
          kind: "limit",
          step: "exploded",
          hash: `0x${"7".repeat(64)}`,
          time: 1,
          tokens: ["USDT", "BTC"],
        },
        { kind: "plan", hash: `0x${"8".repeat(64)}`, time: 2, tokens: ["USDT", "BTC"] },
      ])
    );
    expect(loadActivity(USER, appTokens)).toEqual([]);
  });
});
