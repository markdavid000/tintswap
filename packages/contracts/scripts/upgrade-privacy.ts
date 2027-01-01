import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = { plans: Address; limitOrders: Address };

const TARGETS = [
  { key: "plans", name: "TintPlans", version: "1.1.0" },
  { key: "limitOrders", name: "TintLimitOrders", version: "1.1.0" },
] as const;

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;

for (const target of TARGETS) {
  const address = record[target.key];
  const contract = await connection.viem.getContractAt(target.name, address);
  const currentOwner = await contract.read.owner();
  if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
    throw new Error(`${target.name} belongs to ${currentOwner}, not ${owner.account.address}.`);
  }
  if ((await contract.read.version()) !== target.version) {
    await api.upgradeProxy(address, target.name, { kind: "uups" });
    console.log(`done: ${target.name} upgraded`);
  }
  console.log(`${target.name} version: ${await contract.read.version()}`);
}
