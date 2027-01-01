import { formatAmount } from "@/lib/amount";
import { type AppToken, findToken } from "@/config/tokens";
import { shortAddress } from "@/lib/address";
import { activityCopy } from "../copy";
import type { ActivityItem } from "../types";

const copy = activityCopy;
const COIN_DECIMALS = 18;
const SHOWN_SYMBOLS = 3;

export type ItemIcon = "swap" | "send" | "receive" | "shield" | "claim" | "app";

export type ItemAmount =
  | { kind: "hidden"; label: string }
  | { kind: "label"; label: string }
  | {
      kind: "amount";
      amount: bigint;
      decimals: number;
      symbol: string;
      priceToken: AppToken | null;
      direction: "in" | "out" | "none";
    };

export interface ItemCounterparty {
  label: string;
  value: string;
  kind: "address" | "receipt";
}

export interface ItemView {
  title: string;
  icon: ItemIcon;
  tokens: AppToken[];
  coin: boolean;
  amount: ItemAmount;
  counterparty: ItemCounterparty;
  symbols: string[];
  addresses: string[];
}

function symbolList(tokens: readonly AppToken[]) {
  const shown = tokens.slice(0, SHOWN_SYMBOLS).map((token) => token.symbol);
  const rest = tokens.length - shown.length;
  return [shown.join(", "), rest > 0 ? copy.amounts.more(rest) : null].filter(Boolean).join(" ");
}

function tokenSymbols(tokens: readonly AppToken[]) {
  return tokens.flatMap((token) => [token.symbol, token.publicSymbol, token.hiddenSymbol]);
}

function receipt(item: ActivityItem): ItemCounterparty {
  return { label: copy.address.receipt, value: item.hash, kind: "receipt" };
}

export function shortCounterparty(counterparty: ItemCounterparty) {
  return shortAddress(counterparty.value);
}

function describeApp(item: Extract<ActivityItem, { source: "app" }>): ItemView {
  const entry = item.entry;
  const base = { addresses: [item.hash], counterparty: receipt(item), coin: false };
  switch (entry.kind) {
    case "swap":
      return {
        ...base,
        title: copy.kinds.swap,
        icon: "swap",
        tokens: entry.tokens,
        amount: {
          kind: "hidden",
          label: copy.amounts.swapPair(entry.tokens[0].symbol, entry.tokens[1].symbol),
        },
        symbols: tokenSymbols(entry.tokens),
      };
    case "limit":
    case "plan":
      return {
        ...base,
        title: entry.kind === "limit" ? copy.kinds.limit[entry.step] : copy.kinds.plan[entry.step],
        icon: "swap",
        tokens: entry.tokens,
        amount: {
          kind: "hidden",
          label: copy.amounts.swapPair(entry.tokens[0].symbol, entry.tokens[1].symbol),
        },
        symbols: tokenSymbols(entry.tokens),
      };
    case "claim":
      return {
        ...base,
        title: entry.hidden ? copy.kinds.hiddenClaim : copy.kinds.claim,
        icon: "claim",
        tokens: entry.tokens,
        amount: entry.hidden
          ? { kind: "hidden", label: symbolList(entry.tokens) }
          : { kind: "label", label: symbolList(entry.tokens) },
        symbols: tokenSymbols(entry.tokens),
      };
    case "bnb":
      return {
        ...base,
        title: copy.kinds.bnb,
        icon: "claim",
        tokens: [],
        coin: true,
        amount: {
          kind: "amount",
          amount: entry.amount,
          decimals: COIN_DECIMALS,
          symbol: copy.amounts.testBnb,
          priceToken: findToken("BNB"),
          direction: "in",
        },
        symbols: [copy.amounts.testBnb, "BNB"],
      };
    case "proof": {
      const [token] = entry.tokens;
      return {
        ...base,
        title: copy.kinds.proof,
        icon: "shield",
        tokens: entry.tokens,
        amount: {
          kind: "label",
          label: copy.amounts.atLeast(formatAmount(entry.threshold, token.decimals), token.symbol),
        },
        symbols: tokenSymbols(entry.tokens),
      };
    }
    case "shield":
    case "unshield":
    case "send": {
      const [token] = entry.tokens;
      return {
        ...base,
        title: copy.kinds[entry.kind],
        icon: entry.kind === "send" ? "send" : "shield",
        tokens: entry.tokens,
        amount: {
          kind: "amount",
          amount: entry.amount,
          decimals: token.decimals,
          symbol: token.symbol,
          priceToken: token,
          direction: entry.kind === "send" ? "out" : "none",
        },
        symbols: tokenSymbols(entry.tokens),
        ...(entry.kind === "send"
          ? {
              counterparty: { label: copy.address.to, value: entry.to, kind: "address" as const },
              addresses: [item.hash, entry.to],
            }
          : {}),
      };
    }
  }
}

function describeWallet(item: Extract<ActivityItem, { source: "wallet" }>): ItemView {
  if (item.kind === "app") {
    return {
      title: copy.kinds.app,
      icon: "app",
      tokens: [],
      coin: false,
      amount: { kind: "label", label: copy.amounts.noTokens },
      counterparty: item.app
        ? { label: copy.address.app, value: item.app, kind: "address" }
        : receipt(item),
      symbols: [],
      addresses: item.app ? [item.hash, item.app] : [item.hash],
    };
  }
  const sent = item.kind === "sent";
  const asset = item.asset;
  const counterparty: ItemCounterparty = {
    label: sent ? copy.address.to : copy.address.from,
    value: item.counterparty,
    kind: "address",
  };
  const shared = {
    title: sent ? copy.kinds.sent : copy.kinds.received,
    icon: sent ? ("send" as const) : ("receive" as const),
    counterparty,
  };
  const direction = sent ? ("out" as const) : ("in" as const);
  if (asset.kind === "coin") {
    return {
      ...shared,
      tokens: [],
      coin: true,
      amount: {
        kind: "amount",
        amount: item.amount,
        decimals: COIN_DECIMALS,
        symbol: copy.amounts.testBnb,
        priceToken: findToken("BNB"),
        direction,
      },
      symbols: [copy.amounts.testBnb, "BNB"],
      addresses: [item.hash, item.counterparty],
    };
  }
  const symbol = asset.symbol ?? copy.amounts.someToken;
  return {
    ...shared,
    tokens: asset.token ? [asset.token] : [],
    coin: false,
    amount:
      asset.decimals === null
        ? { kind: "label", label: symbol }
        : {
            kind: "amount",
            amount: item.amount,
            decimals: asset.decimals,
            symbol,
            priceToken: asset.token,
            direction,
          },
    symbols: asset.token ? tokenSymbols([asset.token]) : asset.symbol ? [asset.symbol] : [],
    addresses: [item.hash, item.counterparty, asset.address],
  };
}

export function describeItem(item: ActivityItem): ItemView {
  return item.source === "app" ? describeApp(item) : describeWallet(item);
}
