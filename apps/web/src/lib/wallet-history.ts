import { type Address, type Hash, isAddress, isHash } from "viem";

type WalletRecordKind = "coin" | "token" | "call";

export interface WalletRecordToken {
  address: Address;
  symbol: string | null;
  decimals: number | null;
}

export interface WalletRecord {
  hash: Hash;
  time: number;
  from: Address;
  to: Address | null;
  value: string;
  token?: WalletRecordToken;
  kind: WalletRecordKind;
}

export type WalletHistoryAnswer =
  | { status: "ready"; records: WalletRecord[] }
  | { status: "unavailable"; reason: "no-key" | "provider-failed" };

function isRecordToken(value: unknown): value is WalletRecordToken {
  return (
    typeof value === "object" &&
    value !== null &&
    "address" in value &&
    typeof value.address === "string" &&
    isAddress(value.address, { strict: false }) &&
    "symbol" in value &&
    (value.symbol === null || typeof value.symbol === "string") &&
    "decimals" in value &&
    (value.decimals === null || typeof value.decimals === "number")
  );
}

function isWalletRecord(value: unknown): value is WalletRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    "hash" in value &&
    typeof value.hash === "string" &&
    isHash(value.hash) &&
    "time" in value &&
    typeof value.time === "number" &&
    "from" in value &&
    typeof value.from === "string" &&
    isAddress(value.from, { strict: false }) &&
    "to" in value &&
    (value.to === null ||
      (typeof value.to === "string" && isAddress(value.to, { strict: false }))) &&
    "value" in value &&
    typeof value.value === "string" &&
    /^\d+$/.test(value.value) &&
    "kind" in value &&
    (value.kind === "coin" || value.kind === "token" || value.kind === "call") &&
    (!("token" in value) || value.token === undefined || isRecordToken(value.token))
  );
}

export function readWalletHistory(body: unknown): WalletHistoryAnswer {
  if (typeof body !== "object" || body === null || !("status" in body)) {
    throw new Error("The wallet history answer was not understood.");
  }
  if (body.status === "unavailable" && "reason" in body) {
    if (body.reason === "no-key" || body.reason === "provider-failed") {
      return { status: "unavailable", reason: body.reason };
    }
  }
  if (body.status === "ready" && "records" in body && Array.isArray(body.records)) {
    const records: unknown[] = body.records;
    if (records.every(isWalletRecord)) return { status: "ready", records };
  }
  throw new Error("The wallet history answer was not understood.");
}
