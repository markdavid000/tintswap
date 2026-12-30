import { describe, expect, it } from "vitest";
import { explorerReceiptUrl } from "@/config/chain";
import { findToken } from "@/config/tokens";
import type { Activity } from "@/lib/activity";
import { activityCopy } from "../copy";
import { buildStatement, csvCell, statementFileName } from "./statement";

const usdt = findToken("USDT");
const btc = findToken("BTC");
const eth = findToken("ETH");
if (!usdt || !btc || !eth) throw new Error("Tokens missing");

const labels = activityCopy.statement;
const FRIEND = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2" as const;
const NOW = Date.UTC(2026, 11, 30, 12, 0, 0) / 1000;
const hash = (n: number) => `0x${String(n).repeat(64)}` as const;

function rows(csv: string) {
  return csv.split("\r\n");
}

describe("csvCell", () => {
  it("leaves plain text alone", () => {
    expect(csvCell("USDT")).toBe("USDT");
    expect(csvCell("")).toBe("");
  });

  it("quotes commas, quotes and line breaks, doubling inner quotes", () => {
    expect(csvCell("USDT, BTC")).toBe('"USDT, BTC"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("one\ntwo")).toBe('"one\ntwo"');
    expect(csvCell("one\r\ntwo")).toBe('"one\r\ntwo"');
  });

  it("stops spreadsheets from running a cell as a formula", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("=1,2")).toBe('"\'=1,2"');
  });
});

describe("buildStatement", () => {
  it("starts with the header row", () => {
    const csv = buildStatement({ entries: [], balances: [], generatedAt: NOW }, labels);
    const h = labels.headers;
    expect(rows(csv)).toEqual([
      [h.date, h.kind, h.tokens, h.amount, h.note, h.counterparty, h.receipt].join(","),
    ]);
  });

  it("writes every kind of activity, newest first, with amounts only where known", () => {
    const entries: Activity[] = [
      { kind: "swap", hash: hash(1), time: NOW - 600, tokens: [usdt, btc] },
      {
        kind: "send",
        hash: hash(2),
        time: NOW - 60,
        tokens: [usdt],
        amount: 5_250_000n,
        to: FRIEND,
      },
      { kind: "shield", hash: hash(3), time: NOW - 120, tokens: [btc], amount: 100n },
      { kind: "unshield", hash: hash(4), time: NOW - 180, tokens: [usdt], amount: 1_000_000n },
      { kind: "claim", hash: hash(5), time: NOW - 240, hidden: true, tokens: [usdt, eth] },
      { kind: "claim", hash: hash(6), time: NOW - 300, hidden: false, tokens: [btc] },
      { kind: "bnb", hash: hash(7), time: NOW - 360, amount: 5n * 10n ** 15n },
    ];
    const lines = rows(buildStatement({ entries, balances: [], generatedAt: NOW }, labels));
    expect(lines).toHaveLength(8);
    expect(lines[1]).toBe(
      [
        "2026-12-30T11:59:00.000Z",
        labels.kinds.send,
        "USDT",
        "5.25",
        "",
        FRIEND,
        explorerReceiptUrl(hash(2)),
      ].join(",")
    );
    expect(lines[2]).toBe(
      [
        "2026-12-30T11:58:00.000Z",
        labels.kinds.shield,
        "BTC",
        "0.0001",
        "",
        "",
        explorerReceiptUrl(hash(3)),
      ].join(",")
    );
    expect(lines[3]).toContain(`${labels.kinds.unshield},USDT,1,,,`);
    expect(lines[4]).toContain(`${labels.kinds.hiddenClaim},"USDT, ETH",,${labels.notes.hidden},,`);
    expect(lines[5]).toContain(`${labels.kinds.claim},BTC,,${labels.notes.seeReceipt},,`);
    expect(lines[6]).toContain(`${labels.kinds.bnb},${labels.testBnb},0.005,,,`);
    expect(lines[7]).toBe(
      [
        "2026-12-30T11:50:00.000Z",
        labels.kinds.swap,
        '"USDT, BTC"',
        "",
        labels.notes.hidden,
        "",
        explorerReceiptUrl(hash(1)),
      ].join(",")
    );
  });

  it("adds revealed hidden balances after the activity, dated when the file was made", () => {
    const csv = buildStatement(
      {
        entries: [{ kind: "swap", hash: hash(1), time: NOW - 60, tokens: [usdt, btc] }],
        balances: [
          { token: usdt, amount: 12_345_678n },
          { token: btc, amount: 0n },
        ],
        generatedAt: NOW,
      },
      labels
    );
    const lines = rows(csv);
    expect(lines).toHaveLength(4);
    expect(lines[2]).toBe(
      [
        "2026-12-30T12:00:00.000Z",
        labels.kinds.balance,
        "USDT",
        "12.345678",
        labels.notes.balance,
        "",
        "",
      ].join(",")
    );
    expect(lines[3]).toContain(`${labels.kinds.balance},BTC,0,`);
  });
});

describe("buildStatement with balance proofs", () => {
  it("writes the amount proved, never the balance", () => {
    const csv = buildStatement(
      {
        entries: [
          {
            kind: "proof",
            hash: hash(5),
            time: NOW,
            tokens: [usdt],
            threshold: 1_000_000_000n,
            proofId: 3n,
          },
        ],
        balances: [],
        generatedAt: NOW,
      },
      labels
    );
    expect(rows(csv)[1]).toBe(
      [
        "2026-12-30T12:00:00.000Z",
        labels.kinds.proof,
        "USDT",
        "1000",
        labels.notes.atLeast,
        "",
        explorerReceiptUrl(hash(5)),
      ].join(",")
    );
  });
});

describe("statementFileName", () => {
  it("names the file after the short wallet and the local date", () => {
    expect(
      statementFileName("0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77", new Date(2026, 0, 5, 23, 30))
    ).toBe("tintswap-statement-0x300fac77-2026-01-05.csv");
  });
});
