import { readFileSync, writeFileSync } from "node:fs";
import { OFFICIAL_TOKENS, TOKENS } from "../config/tokens.js";

type Address = `0x${string}`;
type Deployment = {
  chainId: number;
  tokens: Record<string, { underlying: Address; confidential: Address } | undefined>;
  bnbPool?: Address;
};

const ICONS: Record<string, string> = {
  USDT: "usdt",
  USDC: "usdc",
  BTC: "btc",
  ETH: "eth",
  BNB: "bnb",
  BSC_USDT: "usdt",
  BSC_USDC: "usdc",
  BSC_BTCB: "btc",
  BSC_ETH: "eth",
};
const network = process.env.TOKENLIST_NETWORK ?? "bscTestnet";
const baseUrl = process.env.TOKENLIST_SITE_URL;
if (!baseUrl)
  throw new Error(
    "Set TOKENLIST_SITE_URL to the site's address, for example https://tintswap.vercel.app"
  );

const record = JSON.parse(readFileSync(`deployments/${network}.json`, "utf8")) as Deployment;
const logo = (key: string) => (ICONS[key] ? `${baseUrl}/tokens/${ICONS[key]}.svg` : undefined);

function addressesOf(key: string) {
  const addresses = record.tokens[key];
  if (!addresses) throw new Error(`${key} is missing from the deployment record.`);
  return addresses;
}

const tintswap = TOKENS.flatMap((token) => {
  const { underlying, confidential } = addressesOf(token.key);
  const common = { chainId: record.chainId, logoURI: logo(token.key), tags: ["test"] };
  return [
    {
      ...common,
      address: underlying,
      name: token.name,
      symbol: token.symbol,
      decimals: token.decimals,
    },
    {
      ...common,
      address: confidential,
      name: token.confidentialName,
      symbol: token.confidentialSymbol,
      decimals: 6,
      tags: ["test", "confidential"],
      extensions: { underlying },
    },
  ];
});

const bnbPool = record.bnbPool;
const official = OFFICIAL_TOKENS.flatMap((token) => {
  const addresses = record.tokens[token.key];
  if (!addresses) return [];
  const common = { chainId: record.chainId, logoURI: logo(token.key) };
  return [
    {
      ...common,
      address: addresses.underlying,
      name: token.name,
      symbol: token.symbol,
      decimals: token.decimals,
      tags: ["bnbchain"],
    },
    {
      ...common,
      address: addresses.confidential,
      name: token.confidentialName,
      symbol: token.confidentialSymbol,
      decimals: 6,
      tags: ["bnbchain", "confidential"],
      extensions: bnbPool
        ? { underlying: addresses.underlying, pool: bnbPool }
        : { underlying: addresses.underlying },
    },
  ];
});

const tokens = [...tintswap, ...official];

const list = {
  name: "TintSwap test tokens",
  timestamp: new Date().toISOString(),
  version: { major: 1, minor: 0, patch: 0 },
  tags: {
    test: { name: "Test", description: "A test token with no money value" },
    bnbchain: {
      name: "BNB Chain test token",
      description: "BNB Chain's official test token, from the BNB Chain faucet",
    },
    confidential: { name: "Confidential", description: "Balances and amounts are encrypted" },
  },
  tokens,
};

writeFileSync("../../apps/web/public/tokenlist.json", `${JSON.stringify(list, null, 2)}\n`);
console.log(`Wrote ${tokens.length} tokens`);
