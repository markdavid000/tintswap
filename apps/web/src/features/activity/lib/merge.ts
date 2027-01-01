import { type Address, getAddress, isAddressEqual } from "viem";
import { type AppToken, appTokens } from "@/config/tokens";
import type { Activity } from "@/lib/activity";
import type { WalletRecord, WalletRecordToken } from "@/lib/wallet-history";
import type { ActivityItem, MovedAsset, TokenNames } from "../types";

function knownToken(address: Address): { token: AppToken; decimals: number } | null {
  for (const token of appTokens) {
    if (isAddressEqual(token.address, address)) return { token, decimals: token.publicDecimals };
    if (isAddressEqual(token.confidentialAddress, address)) {
      return { token, decimals: token.decimals };
    }
  }
  return null;
}

export function unknownTokenAddresses(records: readonly WalletRecord[]): Address[] {
  const seen = new Map<string, Address>();
  for (const record of records) {
    if (!record.token || knownToken(record.token.address)) continue;
    seen.set(record.token.address.toLowerCase(), getAddress(record.token.address));
  }
  return [...seen.values()];
}

function tokenAsset(token: WalletRecordToken, names: TokenNames): MovedAsset {
  const address = getAddress(token.address);
  const known = knownToken(address);
  if (known) {
    return {
      kind: "token",
      address,
      token: known.token,
      symbol: known.token.symbol,
      decimals: known.decimals,
    };
  }
  const read = names.get(address.toLowerCase());
  return {
    kind: "token",
    address,
    token: null,
    symbol: read?.symbol ?? token.symbol,
    decimals: read?.decimals ?? token.decimals,
  };
}

function walletItems(
  hash: string,
  records: readonly WalletRecord[],
  user: Address,
  names: TokenNames
): ActivityItem[] {
  const items: ActivityItem[] = [];
  const moved = (record: WalletRecord, asset: MovedAsset, index: number) => {
    const sent = isAddressEqual(record.from, user);
    const received = record.to !== null && isAddressEqual(record.to, user);
    if (!sent && !received) return;
    items.push({
      id: `${hash}:${index}`,
      source: "wallet",
      hash: record.hash,
      time: record.time,
      kind: sent ? "sent" : "received",
      asset,
      amount: BigInt(record.value),
      counterparty: getAddress(sent ? (record.to ?? record.from) : record.from),
    });
  };
  records.forEach((record, index) => {
    if (record.kind === "coin") moved(record, { kind: "coin" }, index);
    if (record.kind === "token" && record.token)
      moved(record, tokenAsset(record.token, names), index);
  });
  const call = records.find((record) => record.kind === "call");
  if (items.length === 0 && call && isAddressEqual(call.from, user)) {
    items.push({
      id: `${hash}:app`,
      source: "wallet",
      hash: call.hash,
      time: call.time,
      kind: "app",
      app: call.to === null ? null : getAddress(call.to),
    });
  }
  return items;
}

export function mergeActivity(
  entries: readonly Activity[],
  records: readonly WalletRecord[],
  user: Address,
  names: TokenNames
): ActivityItem[] {
  const own = new Set(entries.map((entry) => entry.hash.toLowerCase()));
  const items: ActivityItem[] = entries.map((entry) => ({
    id: `${entry.kind}:${entry.hash}`,
    source: "app",
    hash: entry.hash,
    time: entry.time,
    entry,
  }));
  const byHash = new Map<string, WalletRecord[]>();
  for (const record of records) {
    const hash = record.hash.toLowerCase();
    if (own.has(hash)) continue;
    byHash.set(hash, [...(byHash.get(hash) ?? []), record]);
  }
  for (const [hash, group] of byHash) items.push(...walletItems(hash, group, user, names));
  return items.sort((a, b) => b.time - a.time);
}
