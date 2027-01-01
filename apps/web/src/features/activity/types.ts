import type { Address, Hash } from "viem";
import type { AppToken } from "@/config/tokens";
import type { Activity } from "@/lib/activity";

export type MovedAsset =
  | { kind: "coin" }
  | {
      kind: "token";
      address: Address;
      token: AppToken | null;
      symbol: string | null;
      decimals: number | null;
    };

interface ItemBase {
  id: string;
  hash: Hash;
  time: number;
}

export type ActivityItem =
  | (ItemBase & { source: "app"; entry: Activity })
  | (ItemBase & {
      source: "wallet";
      kind: "sent" | "received";
      asset: MovedAsset;
      amount: bigint;
      counterparty: Address;
    })
  | (ItemBase & { source: "wallet"; kind: "app"; app: Address | null });

export interface TokenName {
  symbol: string | null;
  decimals: number | null;
}

export type TokenNames = ReadonlyMap<string, TokenName>;
