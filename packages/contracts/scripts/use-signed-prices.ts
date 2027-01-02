import { readFileSync } from "node:fs";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";
import { OFFICIAL_TOKENS, TOKENS } from "../config/tokens.js";
import { signedSourceChanges } from "./signed-sources.js";

type Address = `0x${string}`;
type Deployment = { prices: Address; tokens: Record<string, { confidential: Address }> };

const REQUIRED_PRICES_VERSION = "1.4.0";
const dryRun = process.env.DRY_RUN === "1";

const connection = await hre.network.create();
const publicClient = await connection.viem.getPublicClient();
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;
const prices = await connection.viem.getContractAt("TintPrices", record.prices);

const currentOwner = await prices.read.owner();
if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
  throw new Error(`The price contract belongs to ${currentOwner}, not ${owner.account.address}.`);
}
const version = await prices.read.version();
if (version !== REQUIRED_PRICES_VERSION) {
  throw new Error(
    `The price contract is version ${version}. Run pnpm --filter @tintswap/contracts upgrade-prices:bsc-testnet first.`
  );
}

const changes = await signedSourceChanges(
  [...TOKENS, ...OFFICIAL_TOKENS],
  record.tokens,
  async (token) => {
    const source = await prices.read.sourceOf([token]);
    const feedId = Number(BigInt(source.feedId));
    const feed = await prices.read.signedFeedOf([feedId]);
    return { kind: source.kind, maxAge: source.maxAge, feedId, ...feed };
  }
);

for (const change of changes) {
  console.log(`plan: ${change.key} -> feed ${change.args[1]} (${change.reason})`);
  if (dryRun) continue;
  const hash = await prices.write.setSignedSource(change.args);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${change.key} failed in ${hash}.`);
  console.log(`done: ${change.key}`);
}
if (changes.length === 0) console.log("Every signed price is already set.");
if (dryRun) {
  console.log("dry run: nothing was sent.");
} else {
  console.log("Next: upgrade-plans:bsc-testnet, then upgrade-limit-orders:bsc-testnet");
}
