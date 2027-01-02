import {
  OFFICIAL_TOKENS,
  POOL_FEE_BPS,
  TOKENS,
  bscTestnetDeployment,
  type OfficialTokenConfig,
  type TokenConfig,
} from "@tintswap/contracts";
import { type Address, parseUnits } from "viem";
import { OFFICIAL_FAUCET_URL } from "./chain";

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
  BSC_USDT: "/tokens/usdt.svg",
  BSC_USDC: "/tokens/usdc.svg",
  BSC_BTCB: "/tokens/btc.svg",
  BSC_ETH: "/tokens/eth.svg",
  BSC_DAI: "/tokens/dai.png",
  BSC_BUSD: "/tokens/busd.png",
  BSC_XRP: "/tokens/xrp.svg",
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
  BSC_USDT: "Crypto.USDT/USD",
  BSC_USDC: "Crypto.USDC/USD",
  BSC_BTCB: "Crypto.BTC/USD",
  BSC_ETH: "Crypto.ETH/USD",
  BSC_DAI: "Crypto.DAI/USD",
  BSC_XRP: "Crypto.XRP/USD",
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
  BSC_USDT: "dollars",
  BSC_USDC: "dollars",
  BSC_DAI: "dollars",
  BSC_BUSD: "dollars",
};

export type SwapPool = "tintswap" | "bnb-chain";

export const SWAP_POOL_ORDER: readonly SwapPool[] = ["tintswap", "bnb-chain"];

export const SWAP_POOLS: Record<SwapPool, Address | null> = {
  tintswap: bscTestnetDeployment.pool,
  "bnb-chain": bscTestnetDeployment.bnbPool,
};

const MAX_SWAP: Record<string, string> = {
  BSC_USDT: "20",
  BSC_USDC: "20",
  BSC_DAI: "20",
  BSC_BUSD: "20",
  BSC_XRP: "10",
  BSC_ETH: "0.005",
  BSC_BTCB: "0.0002",
};

const NO_SUPPLY_YET: ReadonlySet<string> = new Set(["BSC_BUSD", "BSC_XRP"]);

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
  pool: SwapPool;
  maxSwap: bigint | null;
  supplied: boolean;
}

function toAppToken(token: TokenConfig | OfficialTokenConfig): AppToken {
  const addresses = bscTestnetDeployment.tokens[token.key];
  if (!addresses) throw new Error(`${token.key} is missing from the deployment record.`);
  const official = token.origin === "official";
  const maxSwap = MAX_SWAP[token.key];
  return {
    key: token.key,
    name: token.display,
    symbol: official ? token.symbol : token.key,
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
    drop: official || token.drop === null ? null : parseUnits(token.drop, token.decimals),
    pool: official ? "bnb-chain" : "tintswap",
    maxSwap: maxSwap ? parseUnits(maxSwap, CONFIDENTIAL_DECIMALS) : null,
    supplied: !NO_SUPPLY_YET.has(token.key),
  };
}

export const appTokens: readonly AppToken[] = [
  ...TOKENS.map(toAppToken),
  ...OFFICIAL_TOKENS.filter((token) => bscTestnetDeployment.tokens[token.key]).map(toAppToken),
];

export const listedTokens: readonly AppToken[] = appTokens.filter((token) => token.supplied);

export function faucetHref(token: AppToken): string {
  return token.pool === "bnb-chain" ? OFFICIAL_FAUCET_URL : "/faucet";
}

export function findToken(key: string | null): AppToken | null {
  return appTokens.find((token) => token.key === key) ?? null;
}

export type SignedFeed = Extract<AppToken["price"], { kind: "signed" }>;

export const signedFeeds: readonly SignedFeed[] = [
  ...new Map(
    appTokens.flatMap((token) =>
      token.price.kind === "signed" ? [[token.price.feedId, token.price] as const] : []
    )
  ).values(),
];
