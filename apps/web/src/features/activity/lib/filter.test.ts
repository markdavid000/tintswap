import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import type { ActivityItem } from "../types";
import { describeItem } from "./describe";
import { matchesSearch, matchesTime, matchesType } from "./filter";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const hash = (digit: string) => `0x${digit.repeat(64)}` as const;
const NOW = Math.floor(new Date(2026, 11, 31, 15, 0).getTime() / 1000);
const DAY = 86_400;

const swap: ActivityItem = {
  id: "swap",
  source: "app",
  hash: hash("1"),
  time: NOW - 60,
  entry: { kind: "swap", hash: hash("1"), time: NOW - 60, tokens: [usdt, btc] },
};
const shield: ActivityItem = {
  id: "shield",
  source: "app",
  hash: hash("2"),
  time: NOW - 3 * DAY,
  entry: { kind: "unshield", hash: hash("2"), time: NOW - 3 * DAY, tokens: [usdt], amount: 1n },
};
const claim: ActivityItem = {
  id: "claim",
  source: "app",
  hash: hash("3"),
  time: NOW - 20 * DAY,
  entry: { kind: "bnb", hash: hash("3"), time: NOW - 20 * DAY, amount: 1n },
};
const received: ActivityItem = {
  id: "received",
  source: "wallet",
  kind: "received",
  hash: hash("4"),
  time: NOW - 40 * DAY,
  asset: { kind: "coin" },
  amount: 1n,
  counterparty: FRIEND,
};
const sent: ActivityItem = { ...received, id: "sent", kind: "sent", time: NOW - 2 * 60 * 60 };
const app: ActivityItem = {
  id: "app",
  source: "wallet",
  kind: "app",
  hash: hash("5"),
  time: NOW - 10,
  app: null,
};
const all = [swap, shield, claim, received, sent, app];

const ids = (keep: (item: ActivityItem) => boolean) => all.filter(keep).map((item) => item.id);

describe("limit and plan entries", () => {
  const order: ActivityItem = {
    id: "order",
    source: "app",
    hash: hash("7"),
    time: NOW - 10,
    entry: { kind: "limit", step: "placed", hash: hash("7"), time: NOW - 10, tokens: [usdt, btc] },
  };
  const plan: ActivityItem = {
    id: "plan",
    source: "app",
    hash: hash("8"),
    time: NOW - 20,
    entry: { kind: "plan", step: "ran", hash: hash("8"), time: NOW - 20, tokens: [usdt, btc] },
  };

  it("counts them as swaps with hidden amounts and names the step", () => {
    expect(matchesType(order, "swap")).toBe(true);
    expect(matchesType(plan, "swap")).toBe(true);
    expect(describeItem(order).title).toBe("Placed a limit order");
    expect(describeItem(plan).title).toBe("Scheduled buy");
    expect(describeItem(order).amount).toEqual({ kind: "hidden", label: "USDT and BTC" });
  });
});

describe("proof entries", () => {
  const proof: ActivityItem = {
    id: "proof",
    source: "app",
    hash: hash("9"),
    time: NOW - 30,
    entry: {
      kind: "proof",
      hash: hash("9"),
      time: NOW - 30,
      tokens: [usdt],
      threshold: 25_000_000n,
      proofId: 3n,
    },
  };

  it("counts a balance proof under Other and shows only the amount asked", () => {
    expect(matchesType(proof, "other")).toBe(true);
    expect(matchesType(proof, "shield")).toBe(false);
    const view = describeItem(proof);
    expect(view.title).toBe("Proved a balance");
    expect(view.amount).toEqual({ kind: "label", label: "At least 25 USDT" });
  });
});

describe("activity filters", () => {
  it("filters by type", () => {
    expect(ids((item) => matchesType(item, "all"))).toHaveLength(6);
    expect(ids((item) => matchesType(item, "swap"))).toEqual(["swap"]);
    expect(ids((item) => matchesType(item, "send"))).toEqual(["sent"]);
    expect(ids((item) => matchesType(item, "received"))).toEqual(["received"]);
    expect(ids((item) => matchesType(item, "shield"))).toEqual(["shield"]);
    expect(ids((item) => matchesType(item, "claim"))).toEqual(["claim"]);
    expect(ids((item) => matchesType(item, "other"))).toEqual(["app"]);
  });

  it("filters by time", () => {
    expect(ids((item) => matchesTime(item, "all", NOW))).toHaveLength(6);
    expect(ids((item) => matchesTime(item, "today", NOW))).toEqual(["swap", "sent", "app"]);
    expect(ids((item) => matchesTime(item, "week", NOW))).toEqual([
      "swap",
      "shield",
      "sent",
      "app",
    ]);
    expect(ids((item) => matchesTime(item, "month", NOW))).toEqual([
      "swap",
      "shield",
      "claim",
      "sent",
      "app",
    ]);
  });

  it("searches token symbols and addresses, ignoring case and spaces", () => {
    const search = (query: string) => ids((item) => matchesSearch(describeItem(item), query));
    expect(search("")).toHaveLength(6);
    expect(search(" btc ")).toEqual(["swap"]);
    expect(search("usdt")).toEqual(["swap", "shield"]);
    expect(search(FRIEND.slice(0, 10).toLowerCase())).toEqual(["received", "sent"]);
    expect(search("tbnb")).toEqual(["claim", "received", "sent"]);
    expect(search(hash("5").slice(0, 12))).toEqual(["app"]);
  });
});
