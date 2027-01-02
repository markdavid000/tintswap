import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = { limitOrders: Address };

const LIMIT_ORDERS_VERSION = "2.2.0";
const REQUIRED_POOL_VERSION = "1.3.0";
const REQUIRED_PRICES_VERSION = "1.4.0";

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;

const orders = await connection.viem.getContractAt("TintLimitOrders", record.limitOrders);
const currentOwner = await orders.read.owner();
if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
  throw new Error(`The limit orders belong to ${currentOwner}, not ${owner.account.address}.`);
}

const pool = await connection.viem.getContractAt("TintSwapPool", await orders.read.pool());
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

if ((await orders.read.version()) !== LIMIT_ORDERS_VERSION) {
  await api.upgradeProxy(record.limitOrders, "TintLimitOrders", { kind: "uups" });
  console.log("done: limit orders upgraded");
}
console.log(`limit orders version: ${await orders.read.version()}`);
