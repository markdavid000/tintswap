import { formatUnits, type Address } from "viem";
import { explorerReceiptUrl } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import type { Activity } from "@/lib/activity";

interface StatementLabels {
  headers: Record<
    "date" | "kind" | "tokens" | "amount" | "note" | "counterparty" | "receipt",
    string
  >;
  kinds: Record<
    | "swap"
    | "claim"
    | "hiddenClaim"
    | "bnb"
    | "shield"
    | "unshield"
    | "send"
    | "proof"
    | "limit"
    | "plan"
    | "balance",
    string
  >;
  notes: Record<"hidden" | "seeReceipt" | "balance" | "atLeast", string>;
  testBnb: string;
}

export interface StatementBalance {
  token: AppToken;
  amount: bigint;
}

interface StatementInput {
  entries: readonly Activity[];
  balances: readonly StatementBalance[];
  generatedAt: number;
}

const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;
const BNB_DECIMALS = 18;

export function csvCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

function isoDate(seconds: number) {
  return new Date(seconds * 1000).toISOString();
}

function symbols(tokens: readonly AppToken[]) {
  return tokens.map((token) => token.symbol).join(", ");
}

function activityRow(entry: Activity, labels: StatementLabels): string[] {
  const date = isoDate(entry.time);
  const receipt = explorerReceiptUrl(entry.hash);
  switch (entry.kind) {
    case "swap":
    case "limit":
    case "plan":
      return [
        date,
        labels.kinds[entry.kind],
        symbols(entry.tokens),
        "",
        labels.notes.hidden,
        "",
        receipt,
      ];
    case "claim":
      return [
        date,
        entry.hidden ? labels.kinds.hiddenClaim : labels.kinds.claim,
        symbols(entry.tokens),
        "",
        entry.hidden ? labels.notes.hidden : labels.notes.seeReceipt,
        "",
        receipt,
      ];
    case "bnb":
      return [
        date,
        labels.kinds.bnb,
        labels.testBnb,
        formatUnits(entry.amount, BNB_DECIMALS),
        "",
        "",
        receipt,
      ];
    case "shield":
    case "unshield":
      return [
        date,
        labels.kinds[entry.kind],
        entry.tokens[0].symbol,
        formatUnits(entry.amount, entry.tokens[0].decimals),
        "",
        "",
        receipt,
      ];
    case "send":
      return [
        date,
        labels.kinds.send,
        entry.tokens[0].symbol,
        formatUnits(entry.amount, entry.tokens[0].decimals),
        "",
        entry.to,
        receipt,
      ];
    case "proof":
      return [
        date,
        labels.kinds.proof,
        entry.tokens[0].symbol,
        formatUnits(entry.threshold, entry.tokens[0].decimals),
        labels.notes.atLeast,
        "",
        receipt,
      ];
  }
}

function balanceRow(balance: StatementBalance, generatedAt: number, labels: StatementLabels) {
  return [
    isoDate(generatedAt),
    labels.kinds.balance,
    balance.token.symbol,
    formatUnits(balance.amount, balance.token.decimals),
    labels.notes.balance,
    "",
    "",
  ];
}

export function buildStatement(input: StatementInput, labels: StatementLabels): string {
  const h = labels.headers;
  const rows = [
    [h.date, h.kind, h.tokens, h.amount, h.note, h.counterparty, h.receipt],
    ...[...input.entries]
      .sort((a, b) => b.time - a.time)
      .map((entry) => activityRow(entry, labels)),
    ...input.balances.map((balance) => balanceRow(balance, input.generatedAt, labels)),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function localDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function statementFileName(address: Address, date: Date) {
  const short = `${address.slice(0, 6)}${address.slice(-4)}`.toLowerCase();
  return `tintswap-statement-${short}-${localDay(date)}.csv`;
}
