import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = { pool: Address; bnbPool?: Address };

const POOL_VERSION = "1.2.0";

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;

const targets: [string, Address][] = [["pool", record.pool]];
if (record.bnbPool) targets.push(["bnbPool", record.bnbPool]);

for (const [name, address] of targets) {
  const pool = await connection.viem.getContractAt("TintSwapPool", address);
  const currentOwner = await pool.read.owner();
  if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
    throw new Error(`The ${name} belongs to ${currentOwner}, not ${owner.account.address}.`);
  }
  if ((await pool.read.version()) !== POOL_VERSION) {
    await api.upgradeProxy(address, "TintSwapPool", { kind: "uups" });
    console.log(`done: ${name} upgraded`);
  }
  console.log(`${name} version: ${await pool.read.version()}`);
}
