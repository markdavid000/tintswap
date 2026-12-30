import { describe, expect, it } from "vitest";
import { findToken } from "@/config/tokens";
import type { Activity } from "@/lib/activity";
import type { WalletRecord } from "@/lib/wallet-history";
import { mergeActivity, unknownTokenAddresses } from "./merge";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens missing");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const STRANGE_TOKEN = "0x1111111111111111111111111111111111111111";
const APP = "0x2222222222222222222222222222222222222222";
const hash = (digit: string) => `0x${digit.repeat(64)}` as const;
const none = new Map();

const swap: Activity = { kind: "swap", hash: hash("1"), time: 500, tokens: [usdt, btc] };

describe("mergeActivity", () => {
  it("keeps the TintSwap entry and drops plain records for the same receipt", () => {
    const records: WalletRecord[] = [
      { hash: hash("1"), time: 500, from: ME, to: APP, value: "0", kind: "call" },
      {
        hash: hash("1"),
        time: 500,
        from: ME,
        to: APP,
        value: "5",
        kind: "token",
        token: { address: usdt.address, symbol: "tUSDT", decimals: 18 },
      },
    ];
    const items = mergeActivity([swap], records, ME, none);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ source: "app", entry: swap });
  });

  it("turns other records into sent, received and app use, newest first", () => {
    const records: WalletRecord[] = [
      { hash: hash("2"), time: 400, from: ME, to: FRIEND, value: "1000", kind: "coin" },
      {
        hash: hash("3"),
        time: 600,
        from: FRIEND,
        to: ME.toLowerCase() as `0x${string}`,
        value: "2500000000000000000",
        kind: "token",
        token: { address: usdt.address, symbol: null, decimals: null },
      },
      { hash: hash("4"), time: 300, from: ME, to: APP, value: "0", kind: "call" },
      { hash: hash("5"), time: 200, from: FRIEND, to: APP, value: "0", kind: "call" },
    ];
    const items = mergeActivity([swap], records, ME, none);
    expect(items.map((item) => (item.source === "app" ? "swap" : item.kind))).toEqual([
      "received",
      "swap",
      "sent",
      "app",
    ]);
    expect(items[0]).toMatchObject({
      kind: "received",
      counterparty: FRIEND,
      amount: 2_500_000_000_000_000_000n,
      asset: { kind: "token", token: usdt, symbol: "USDT", decimals: usdt.publicDecimals },
    });
    expect(items[2]).toMatchObject({ kind: "sent", asset: { kind: "coin" }, amount: 1000n });
    expect(items[3]).toMatchObject({ kind: "app", app: APP });
  });

  it("names unknown tokens from the chain read, then the service, then leaves it open", () => {
    const record = (digit: string, symbol: string | null): WalletRecord => ({
      hash: hash(digit),
      time: 1,
      from: FRIEND,
      to: ME,
      value: "7",
      kind: "token",
      token: { address: STRANGE_TOKEN, symbol, decimals: null },
    });
    expect(unknownTokenAddresses([record("6", null), record("7", "X")])).toEqual([
      "0x1111111111111111111111111111111111111111",
    ]);
    const read = new Map([[STRANGE_TOKEN, { symbol: "CAKE", decimals: 18 }]]);
    expect(mergeActivity([], [record("6", "X")], ME, read)[0]).toMatchObject({
      asset: { symbol: "CAKE", decimals: 18, token: null },
    });
    expect(mergeActivity([], [record("6", "X")], ME, none)[0]).toMatchObject({
      asset: { symbol: "X", decimals: null },
    });
    expect(mergeActivity([], [record("6", null)], ME, none)[0]).toMatchObject({
      asset: { symbol: null },
    });
  });
});
