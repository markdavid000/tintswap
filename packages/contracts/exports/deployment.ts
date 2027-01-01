import record from "../deployments/bscTestnet.json";

type Address = `0x${string}`;

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

function isAddress(value: unknown): value is Address {
  return typeof value === "string" && ADDRESS.test(value);
}

function checked(value: unknown, name: string): Address {
  if (!isAddress(value)) throw new Error(`The deployment record's ${name} is not an address.`);
  return value;
}

function optional(value: unknown, name: string): Address | null {
  return value === undefined ? null : checked(value, name);
}

const fields: Record<string, unknown> = record;

export interface TokenAddresses {
  underlying: Address;
  confidential: Address;
}

const tokens: Record<string, TokenAddresses> = Object.fromEntries(
  Object.entries(record.tokens).map(([key, token]) => [
    key,
    {
      underlying: checked(token.underlying, `${key} token`),
      confidential: checked(token.confidential, `${key} confidential token`),
    },
  ])
);

export const bscTestnetDeployment = {
  chainId: record.chainId,
  startBlock: BigInt(record.startBlock),
  faucet: checked(record.faucet, "faucet"),
  bnbShield: checked(record.bnbShield, "BNB shield"),
  pool: checked(record.pool, "pool"),
  bnbPool: optional(fields.bnbPool, "BNB Chain pool"),
  prices: checked(record.prices, "prices"),
  plans: optional(fields.plans, "plans"),
  limitOrders: optional(fields.limitOrders, "limit orders"),
  proofs: optional(fields.proofs, "proofs"),
  tokens,
};
