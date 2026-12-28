import { POOL_FEE_BPS, TOKENS, type TokenConfig } from "@tintswap/contracts";

const CONFIDENTIAL_DECIMALS = 6;
export const PRICE_DECIMALS = 8;
export const POOL_FEE = BigInt(POOL_FEE_BPS);

const ICONS: Record<string, string> = {
  USDT: "/tokens/usdt.svg",
  USDC: "/tokens/usdc.svg",
  BTC: "/tokens/btc.svg",
  ETH: "/tokens/eth.svg",
  BNB: "/tokens/bnb.svg",
  SOL: "/tokens/sol.svg",
  XRP: "/tokens/xrp.svg",
  DOGE: "/tokens/doge.svg",
  XAU: "/tokens/xau.svg",
  XAG: "/tokens/xag.svg",
  EUR: "/tokens/eur.svg",
  TSLA: "/tokens/tsla.svg",
  VOO: "/tokens/voo.svg",
  QQQ: "/tokens/qqq.svg",
};

export type TokenGroup = "dollars" | "crypto" | "metals" | "currencies" | "stocks";

const GROUPS: Record<string, TokenGroup> = {
  USDT: "dollars",
  USDC: "dollars",
  XAU: "metals",
  XAG: "metals",
  EUR: "currencies",
  TSLA: "stocks",
  VOO: "stocks",
  QQQ: "stocks",
};

export interface AppToken {
  key: string;
  name: string;
  symbol: string;
  publicSymbol: string;
  decimals: number;
  publicDecimals: number;
  icon: string | null;
  group: TokenGroup;
  price: TokenConfig["price"];
}

function toAppToken(token: TokenConfig): AppToken {
  return {
    key: token.key,
    name: token.display,
    symbol: token.key,
    publicSymbol: token.symbol,
    decimals: Math.min(token.decimals, CONFIDENTIAL_DECIMALS),
    publicDecimals: token.decimals,
    icon: ICONS[token.key] ?? null,
    group: GROUPS[token.key] ?? "crypto",
    price: token.price,
  };
}

export const appTokens: readonly AppToken[] = TOKENS.map(toAppToken);

export function findToken(key: string | null): AppToken | null {
  return appTokens.find((token) => token.key === key) ?? null;
}

export const pythPriceIds: readonly `0x${string}`[] = appTokens.flatMap((token) =>
  token.price.kind === "pyth" ? [token.price.priceId] : []
);
