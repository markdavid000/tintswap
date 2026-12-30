import { readFileSync, writeFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = {
  chainId: number;
  pool: Address;
  plans?: Address;
  limitOrders?: Address;
  proofs?: Address;
  privacyStartBlock?: string;
  [key: string]: unknown;
};

const REQUIRED_POOL_VERSION = "1.1.0";

const connection = await hre.network.create();
const { viem, networkName } = connection;
const api = await upgrades(hre, connection);
const publicClient = await viem.getPublicClient();
const [owner] = await viem.getWalletClients();
const file = deploymentFile(networkName);
const record = JSON.parse(readFileSync(file, "utf8")) as Deployment;
const chainId = await publicClient.getChainId();
if (record.chainId !== chainId)
  throw new Error(`${file} belongs to chain ${record.chainId}, not ${chainId}`);

const pool = await viem.getContractAt("TintSwapPool", record.pool);
const poolOwner = await pool.read.owner();
if (poolOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
  throw new Error(`The pool belongs to ${poolOwner}, not ${owner.account.address}.`);
}
const poolVersion = await pool.read.version();
if (poolVersion !== REQUIRED_POOL_VERSION) {
  throw new Error(
    `The pool is version ${poolVersion}. Run pnpm --filter @tintswap/contracts upgrade-pool:bsc-testnet first.`
  );
}

function save() {
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
}

record.privacyStartBlock ??= (await publicClient.getBlockNumber()).toString();
save();
const args = [owner.account.address, record.pool] as const;
record.plans ??= (await api.deployProxy("TintPlans", [...args], { kind: "uups" })).address;
save();
console.log(`plans: ${record.plans}`);
record.limitOrders ??= (
  await api.deployProxy("TintLimitOrders", [...args], { kind: "uups" })
).address;
save();
console.log(`limit orders: ${record.limitOrders}`);
record.proofs ??= (await api.deployProxy("TintProofs", [...args], { kind: "uups" })).address;
save();
console.log(`proofs: ${record.proofs}`);
