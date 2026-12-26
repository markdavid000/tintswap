import { readFileSync, writeFileSync } from "node:fs";
import { TOKENS } from "../config/tokens.js";

type Address = `0x${string}`;
type Deployment = {
  chainId: number;
  tokens: Record<string, { underlying: Address; confidential: Address }>;
};

const ICONS: Record<string, string> = {
  USDT: "usdt",
  USDC: "usdc",
  BTC: "btc",
  ETH: "eth",
  BNB: "bnb",
};
const network = process.env.TOKENLIST_NETWORK ?? "bscTestnet";
const baseUrl = process.env.TOKENLIST_SITE_URL;
if (!baseUrl)
  throw new Error(
    "Set TOKENLIST_SITE_URL to the site's address, for example https://tintswap.vercel.app"
  );

const record = JSON.parse(readFileSync(`deployments/${network}.json`, "utf8")) as Deployment;
const logo = (key: string) => (ICONS[key] ? `${baseUrl}/tokens/${ICONS[key]}.svg` : undefined);

const tokens = TOKENS.flatMap((token) => {
  const { underlying, confidential } = record.tokens[token.key];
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

const list = {
  name: "TintSwap test tokens",
  timestamp: new Date().toISOString(),
  version: { major: 1, minor: 0, patch: 0 },
  tags: {
    test: { name: "Test", description: "A test token with no money value" },
    confidential: { name: "Confidential", description: "Balances and amounts are encrypted" },
  },
  tokens,
};

writeFileSync("../../apps/web/public/tokenlist.json", `${JSON.stringify(list, null, 2)}\n`);
console.log(`Wrote ${tokens.length} tokens`);
