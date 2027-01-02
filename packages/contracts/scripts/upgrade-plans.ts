import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = { plans: Address };

const PLANS_VERSION = "2.1.0";
const REQUIRED_POOL_VERSION = "1.3.0";
const REQUIRED_PRICES_VERSION = "1.4.0";

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;

const plans = await connection.viem.getContractAt("TintPlans", record.plans);
const currentOwner = await plans.read.owner();
if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
  throw new Error(`The scheduled buys belong to ${currentOwner}, not ${owner.account.address}.`);
}

const pool = await connection.viem.getContractAt("TintSwapPool", await plans.read.pool());
const prices = await connection.viem.getContractAt("TintPrices", await pool.read.prices());
const pricesVersion = await prices.read.version();
if (pricesVersion !== REQUIRED_PRICES_VERSION) {
  throw new Error(
    `The price contract is version ${pricesVersion}. Run pnpm --filter @tintswap/contracts upgrade-prices:bsc-testnet first.`
  );
}
const poolVersion = await pool.read.version();
if (poolVersion !== REQUIRED_POOL_VERSION) {
  throw new Error(
    `The pool is version ${poolVersion}. Run pnpm --filter @tintswap/contracts upgrade-pool:bsc-testnet first.`
  );
}

if ((await plans.read.version()) !== PLANS_VERSION) {
  await api.upgradeProxy(record.plans, "TintPlans", { kind: "uups" });
  console.log("done: plans upgraded");
}
console.log(`plans version: ${await plans.read.version()}`);
