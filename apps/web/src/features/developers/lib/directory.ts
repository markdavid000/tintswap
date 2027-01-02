import { bscTestnetDeployment } from "@tintswap/contracts";
import type { Address } from "viem";
import { appChain } from "@/config/chain";
import { type AppToken, type SwapPool, appTokens, findToken } from "@/config/tokens";
import { developersCopy } from "../copy";

export const PRICE_DOCS_URL =
  "https://docs.chain.link/data-feeds/price-feeds/addresses?network=bnb-chain";

type ContractKey = keyof typeof developersCopy.contracts;

export interface ContractEntry {
  key: ContractKey;
  name: string;
  description: string;
  address: Address;
}

export interface TokenEntry {
  token: AppToken;
  visible: Address;
  hidden: Address;
  price: string;
}

const CONTRACT_ORDER: readonly ContractKey[] = ["pool", "bnbPool", "prices", "faucet", "bnbShield"];

export function explorerAddressUrl(address: Address) {
  return `${appChain.blockExplorers.default.url}/address/${address}`;
}

export function contractEntries(): ContractEntry[] {
  return CONTRACT_ORDER.flatMap((key) => {
    const address = bscTestnetDeployment[key];
    return address ? [{ key, ...developersCopy.contracts[key], address }] : [];
  });
}

export function priceLabel(token: AppToken) {
  return token.price.kind === "fixed"
    ? developersCopy.fixedPrice(token.price.usd)
    : developersCopy.chainlinkPrice(token.price.pair);
}

export function tokenEntries(pool: SwapPool): TokenEntry[] {
  return appTokens
    .filter((token) => token.pool === pool)
    .map((token) => ({
      token,
      visible: token.address,
      hidden: token.confidentialAddress,
      price: priceLabel(token),
    }));
}

function required(key: string) {
  const token = findToken(key);
  if (!token) throw new Error(`${key} is missing from the token table.`);
  return token;
}

export function snippetAddresses() {
  const usdt = required("USDT");
  const btc = required("BTC");
  return {
    pool: bscTestnetDeployment.pool,
    prices: bscTestnetDeployment.prices,
    faucet: bscTestnetDeployment.faucet,
    hiddenUsdt: usdt.confidentialAddress,
    hiddenBtc: btc.confidentialAddress,
    usdt: usdt.address,
  };
}
