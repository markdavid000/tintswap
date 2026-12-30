import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = { pool: Address };

const POOL_VERSION = "1.1.0";

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;
const pool = await connection.viem.getContractAt("TintSwapPool", record.pool);

const currentOwner = await pool.read.owner();
if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
  throw new Error(`The pool belongs to ${currentOwner}, not ${owner.account.address}.`);
}

if ((await pool.read.version()) !== POOL_VERSION) {
  await api.upgradeProxy(record.pool, "TintSwapPool", { kind: "uups" });
  console.log("done: pool upgraded");
}
console.log(`pool version: ${await pool.read.version()}`);
