import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { toHex } from "viem";
import { BSC_TESTNET, deploymentFile } from "../config/networks.js";
import { PYTH_MAX_AGE, TOKENS } from "../config/tokens.js";

type Address = `0x${string}`;

const PRICES_VERSION = "1.1.1";
type Deployment = { prices: Address; tokens: Record<string, { confidential: Address }> };

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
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

async function wait(hash: `0x${string}`, what: string) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${what} failed in ${hash}.`);
  console.log(`done: ${what}`);
}

if ((await prices.read.version()) !== PRICES_VERSION) {
  await api.upgradeProxy(record.prices, "TintPrices", { kind: "uups" });
  console.log("done: prices upgraded");
}
console.log(`prices version: ${await prices.read.version()}`);

if ((await prices.read.pythPro()).toLowerCase() !== BSC_TESTNET.pyth.toLowerCase()) {
  await wait(await prices.write.setPythPro([BSC_TESTNET.pyth]), "Pyth Pro set");
}
console.log(`pyth pro: ${await prices.read.pythPro()}`);

for (const token of TOKENS) {
  if (token.price.kind !== "pyth") continue;
  const confidential = record.tokens[token.key].confidential;
  const feed = toHex(token.price.proId, { size: 32 });
  const source = await prices.read.sourceOf([confidential]);
  if (source.pythId === feed && source.maxAge === PYTH_MAX_AGE) continue;
  await wait(
    await prices.write.setPythSource([confidential, feed, PYTH_MAX_AGE]),
    `price:${token.key} -> ${token.price.proId}`
  );
}
console.log("Every live price now reads from Pyth Pro.");
