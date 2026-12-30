import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import type { Activity } from "@/lib/activity";
import { dayLabel, groupByDay, matchesFilter } from "./group";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const NOW = Math.floor(new Date(2026, 11, 30, 15, 0).getTime() / 1000);
const hash = (n: number) => `0x${String(n).repeat(64)}` as const;
const swap: Activity = { kind: "swap", hash: hash(1), time: NOW - 60, tokens: [usdt, btc] };
const shield: Activity = {
  kind: "unshield",
  hash: hash(2),
  time: NOW - 86_400,
  tokens: [usdt],
  amount: 1n,
};
const drip: Activity = { kind: "bnb", hash: hash(3), time: NOW - 3 * 86_400, amount: 1n };

describe("activity grouping", () => {
  it("filters by kind, counting unshields as shields and test BNB as free tokens", () => {
    expect(matchesFilter(swap, "swap")).toBe(true);
    expect(matchesFilter(shield, "shield")).toBe(true);
    expect(matchesFilter(drip, "claim")).toBe(true);
    expect(matchesFilter(swap, "send")).toBe(false);
    expect(matchesFilter(drip, "all")).toBe(true);
  });

  it("groups newest first by day and names today and yesterday", () => {
    const days = groupByDay([drip, swap, shield]);
    expect(days.map((day) => day.entries[0]?.hash)).toEqual([hash(1), hash(2), hash(3)]);
    const words = { today: "Today", yesterday: "Yesterday" };
    expect(dayLabel(swap.time, NOW, words)).toBe("Today");
    expect(dayLabel(shield.time, NOW, words)).toBe("Yesterday");
    expect(dayLabel(drip.time, NOW, words)).not.toMatch(/Today|Yesterday/);
  });
});
