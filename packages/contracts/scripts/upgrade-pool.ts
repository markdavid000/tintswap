import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = { prices: Address; pool: Address; bnbPool?: Address };

const POOL_VERSION = "1.3.0";
const REQUIRED_PRICES_VERSION = "1.3.0";
const SWAP_MAX_AGE = 15n;

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;

const prices = await connection.viem.getContractAt("TintPrices", record.prices);
const pricesVersion = await prices.read.version();
if (pricesVersion !== REQUIRED_PRICES_VERSION) {
  throw new Error(
    `The price contract is version ${pricesVersion}. Run pnpm --filter @tintswap/contracts upgrade-prices:bsc-testnet first.`
  );
}

const targets: [string, Address][] = [["pool", record.pool]];
if (record.bnbPool) targets.push(["bnbPool", record.bnbPool]);

for (const [name, address] of targets) {
  const pool = await connection.viem.getContractAt("TintSwapPool", address);
  const currentOwner = await pool.read.owner();
  if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
    throw new Error(`The ${name} belongs to ${currentOwner}, not ${owner.account.address}.`);
  }
  if ((await pool.read.prices()).toLowerCase() !== record.prices.toLowerCase()) {
    throw new Error(
      `The ${name} reads prices from ${await pool.read.prices()}, not ${record.prices}.`
    );
  }
  if ((await pool.read.version()) !== POOL_VERSION) {
    await api.upgradeProxy(address, "TintSwapPool", {
      kind: "uups",
      call: { fn: "initializeSwapMaxAge", args: [SWAP_MAX_AGE] },
    });
    console.log(`done: ${name} upgraded`);
  }
  console.log(`${name} version: ${await pool.read.version()}`);
  console.log(`${name} swap price limit: ${await pool.read.swapMaxAge()} seconds`);
}
