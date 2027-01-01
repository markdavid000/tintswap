import type * as Contracts from "@tintswap/contracts";
import { type Address, getAddress, pad, toHex } from "viem";

type ContractsModule = typeof Contracts;

function placeholder(index: number): Address {
  return getAddress(pad(toHex(0xb5c000 + index), { size: 20 }));
}

export const BNB_POOL_ADDRESS = placeholder(0);

export function withBnbChainDeployment(actual: ContractsModule): ContractsModule {
  const official = Object.fromEntries(
    actual.OFFICIAL_TOKENS.map((token, index) => [
      token.key,
      { underlying: token.address, confidential: placeholder(index + 1) },
    ])
  );
  return {
    ...actual,
    bscTestnetDeployment: {
      ...actual.bscTestnetDeployment,
      bnbPool: BNB_POOL_ADDRESS,
      tokens: { ...actual.bscTestnetDeployment.tokens, ...official },
    },
  };
}

export function withoutBnbChainDeployment(actual: ContractsModule): ContractsModule {
  const official = new Set(actual.OFFICIAL_TOKENS.map((token) => token.key));
  return {
    ...actual,
    bscTestnetDeployment: {
      ...actual.bscTestnetDeployment,
      bnbPool: null,
      tokens: Object.fromEntries(
        Object.entries(actual.bscTestnetDeployment.tokens).filter(([key]) => !official.has(key))
      ),
    },
  };
}
