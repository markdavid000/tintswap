import { bscTestnetDeployment } from "@tintswap/contracts";
import type { Address } from "viem";
import { appChain } from "@/config/chain";
import { type AppToken, appTokens, findToken } from "@/config/tokens";
import { developersCopy } from "../copy";

export const PYTH_DOCS_URL = "https://docs.pyth.network/pro";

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

const CONTRACT_ORDER: readonly ContractKey[] = ["pool", "prices", "faucet", "bnbShield"];

export function explorerAddressUrl(address: Address) {
  return `${appChain.blockExplorers.default.url}/address/${address}`;
}

export function contractEntries(): ContractEntry[] {
  return CONTRACT_ORDER.map((key) => ({
    key,
    ...developersCopy.contracts[key],
    address: bscTestnetDeployment[key],
  }));
}

export function priceLabel(token: AppToken) {
  return token.price.kind === "fixed"
    ? developersCopy.fixedPrice(token.price.usd)
    : developersCopy.pythPrice(token.price.proId);
}

export function tokenEntries(): TokenEntry[] {
  return appTokens.map((token) => ({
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
