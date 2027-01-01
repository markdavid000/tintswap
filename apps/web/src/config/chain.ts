import type { Address, Hash } from "viem";
import { bscTestnet } from "viem/chains";

export const appChain = bscTestnet;

export const OFFICIAL_FAUCET_URL = "https://www.bnbchain.org/en/testnet-faucet";

export function explorerReceiptUrl(hash: Hash) {
  return `${appChain.blockExplorers.default.url}/tx/${hash}`;
}

export function explorerAddressUrl(address: Address) {
  return `${appChain.blockExplorers.default.url}/address/${address}`;
}

export const HISTORY_RPC_URL = "https://bsc-testnet-rpc.publicnode.com";
export const HISTORY_SPAN = 10_000n;
export const HISTORY_SPANS = 40n;
