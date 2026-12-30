import { type Address, getAddress, hexToBigInt, isAddress, isHash, isHex } from "viem";
import { NODEREAL_BSC_TESTNET_URL } from "@/config/server-env";
import type { WalletRecord } from "./wallet-history";

const PAGE_SIZE = "0x64";
const MAX_PAGES = 2;
const DIRECTIONS = ["from", "to"] as const;
const CACHE_MS = 60_000;
const CACHE_LIMIT = 500;
const CATEGORIES = ["external", "20"];

interface CachedRecords {
  expiresAt: number;
  records: WalletRecord[];
}

const cache = new Map<string, CachedRecords>();

function notUnderstood(): never {
  throw new Error("The wallet history answer was not understood.");
}

function optionalAddress(value: unknown): Address | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !isAddress(value, { strict: false })) notUnderstood();
  return getAddress(value);
}

function requiredAddress(value: unknown): Address {
  return optionalAddress(value) ?? notUnderstood();
}

function hexAmount(value: unknown): bigint {
  if (value === null || value === undefined) return 0n;
  if (typeof value !== "string" || !isHex(value)) notUnderstood();
  return value === "0x" ? 0n : hexToBigInt(value);
}

function decimals(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && isHex(value)) return Number(hexToBigInt(value));
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return notUnderstood();
}

function seconds(transfer: object): number {
  const value =
    "blockTimeStamp" in transfer
      ? transfer.blockTimeStamp
      : "blockTimestamp" in transfer
        ? transfer.blockTimestamp
        : undefined;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && isHex(value)) return Number(hexToBigInt(value));
  return notUnderstood();
}

function field(transfer: object, name: string): unknown {
  return name in transfer ? (transfer as Record<string, unknown>)[name] : undefined;
}

function toWalletRecord(transfer: unknown): WalletRecord | null {
  if (typeof transfer !== "object" || transfer === null) return notUnderstood();
  const category = field(transfer, "category");
  if (category !== "external" && category !== "20") return null;
  const hash = field(transfer, "hash");
  if (typeof hash !== "string" || !isHash(hash)) return notUnderstood();
  const value = hexAmount(field(transfer, "value"));
  const record = {
    hash,
    time: seconds(transfer),
    from: requiredAddress(field(transfer, "from")),
    to: optionalAddress(field(transfer, "to")),
    value: value.toString(),
  };
  if (category === "external") return { ...record, kind: value > 0n ? "coin" : "call" };
  const asset = field(transfer, "asset");
  return {
    ...record,
    kind: "token",
    token: {
      address: requiredAddress(field(transfer, "contractAddress")),
      symbol: typeof asset === "string" && asset !== "" ? asset : null,
      decimals: decimals(field(transfer, "decimal")),
    },
  };
}

function readPage(body: unknown): { transfers: unknown[]; pageKey: string | null } {
  if (typeof body !== "object" || body === null) return notUnderstood();
  if ("error" in body && body.error) throw new Error("The wallet history service refused.");
  if (!("result" in body) || typeof body.result !== "object" || body.result === null) {
    return notUnderstood();
  }
  const result = body.result;
  const transfers = "transfers" in result ? result.transfers : undefined;
  if (transfers === null || transfers === undefined) return { transfers: [], pageKey: null };
  if (!Array.isArray(transfers)) return notUnderstood();
  const pageKey = "pageKey" in result ? result.pageKey : null;
  return {
    transfers,
    pageKey: typeof pageKey === "string" && pageKey !== "" ? pageKey : null,
  };
}

async function askPage(
  address: Address,
  key: string,
  addressType: (typeof DIRECTIONS)[number],
  pageKey: string | null
) {
  const response = await fetch(`${NODEREAL_BSC_TESTNET_URL}/${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "nr_getTransactionByAddress",
      params: [
        {
          category: CATEGORIES,
          address,
          addressType,
          order: "desc",
          excludeZeroValue: false,
          maxCount: PAGE_SIZE,
          ...(pageKey ? { pageKey } : {}),
        },
      ],
    }),
  });
  if (!response.ok) throw new Error(`The wallet history service answered ${response.status}.`);
  return readPage(await response.json());
}

async function fetchDirection(
  address: Address,
  key: string,
  addressType: (typeof DIRECTIONS)[number]
): Promise<WalletRecord[]> {
  const records: WalletRecord[] = [];
  let pageKey: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const answer = await askPage(address, key, addressType, pageKey);
    for (const transfer of answer.transfers) {
      const record = toWalletRecord(transfer);
      if (record) records.push(record);
    }
    pageKey = answer.pageKey;
    if (!pageKey) break;
  }
  return records;
}

async function fetchWalletRecords(address: Address, key: string): Promise<WalletRecord[]> {
  const directions = await Promise.all(
    DIRECTIONS.map((addressType) => fetchDirection(address, key, addressType))
  );
  const unique = new Map<string, WalletRecord>();
  for (const record of directions.flat()) unique.set(JSON.stringify(record), record);
  return [...unique.values()].sort((a, b) => b.time - a.time);
}

export async function walletRecords(
  address: Address,
  key: string,
  nowMs: number
): Promise<WalletRecord[]> {
  const id = address.toLowerCase();
  const cached = cache.get(id);
  if (cached && cached.expiresAt > nowMs) return cached.records;
  const records = await fetchWalletRecords(address, key);
  cache.delete(id);
  cache.set(id, { expiresAt: nowMs + CACHE_MS, records });
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  return records;
}
