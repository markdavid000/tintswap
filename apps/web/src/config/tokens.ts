import { POOL_FEE_BPS, TOKENS, bscTestnetDeployment, type TokenConfig } from "@tintswap/contracts";
import { parseUnits } from "viem";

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
  XAU: "/tokens/xau.png",
  XAG: "/tokens/xag.png",
  EUR: "/tokens/eur.png",
  TSLA: "/tokens/tsla.svg",
  VOO: "/tokens/voo.png",
  QQQ: "/tokens/qqq.png",
};

const CHART_SYMBOLS: Record<string, string> = {
  USDT: "Crypto.USDT/USD",
  USDC: "Crypto.USDC/USD",
  BTC: "Crypto.BTC/USD",
  ETH: "Crypto.ETH/USD",
  BNB: "Crypto.BNB/USD",
  SOL: "Crypto.SOL/USD",
  XRP: "Crypto.XRP/USD",
  DOGE: "Crypto.DOGE/USD",
  XAU: "Metal.XAU/USD",
  XAG: "Metal.XAG/USD",
  EUR: "FX.EUR/USD",
  TSLA: "Equity.US.TSLA/USD",
  VOO: "Equity.US.VOO/USD",
  QQQ: "Equity.US.QQQ/USD",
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
  hiddenSymbol: string;
  decimals: number;
  publicDecimals: number;
  icon: string | null;
  group: TokenGroup;
  chartSymbol: string | null;
  price: TokenConfig["price"];
  address: `0x${string}`;
  confidentialAddress: `0x${string}`;
  drop: bigint | null;
}

function toAppToken(token: TokenConfig): AppToken {
  const addresses = bscTestnetDeployment.tokens[token.key];
  if (!addresses) throw new Error(`${token.key} is missing from the deployment record.`);
  return {
    key: token.key,
    name: token.display,
    symbol: token.key,
    publicSymbol: token.symbol,
    hiddenSymbol: token.confidentialSymbol,
    decimals: Math.min(token.decimals, CONFIDENTIAL_DECIMALS),
    publicDecimals: token.decimals,
    icon: ICONS[token.key] ?? null,
    group: GROUPS[token.key] ?? "crypto",
    chartSymbol: CHART_SYMBOLS[token.key] ?? null,
    price: token.price,
    address: addresses.underlying,
    confidentialAddress: addresses.confidential,
    drop: token.drop === null ? null : parseUnits(token.drop, token.decimals),
  };
}

export const appTokens: readonly AppToken[] = TOKENS.map(toAppToken);

export function findToken(key: string | null): AppToken | null {
  return appTokens.find((token) => token.key === key) ?? null;
}

export const pythPriceIds: readonly `0x${string}`[] = appTokens.flatMap((token) =>
  token.price.kind === "pyth" ? [token.price.priceId] : []
);
