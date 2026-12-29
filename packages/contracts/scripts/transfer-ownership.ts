import { readFileSync, writeFileSync } from "node:fs";
import hre from "hardhat";
import { formatEther, parseEther } from "viem";
import { deploymentFile } from "../config/networks.js";
import { TOKENS } from "../config/tokens.js";
import { checkHandOver, finishHandOver, startHandOver } from "./hand-over.js";

type Address = `0x${string}`;
type Deployment = {
  deployer: Address;
  owner?: Address;
  testTokenBeacon: Address;
  tokens: Record<string, { underlying: Address; confidential: Address }>;
  prices: Address;
  faucet: Address;
  bnbShield: Address;
  pool: Address;
};

const OWNER_GAS = parseEther("0.01");
const OWNER_GAS_MINIMUM = parseEther("0.005");

const expected = process.env.OWNER_ADDRESS;
if (!expected) {
  throw new Error("Set OWNER_ADDRESS to the owner wallet's address, as a check on the keystore.");
}

const file = deploymentFile("bscTestnet");
const record = JSON.parse(readFileSync(file, "utf8")) as Deployment;
const deployerConnection = await hre.network.create("bscTestnet");
const ownerConnection = await hre.network.create("bscTestnetOwner");
const publicClient = await deployerConnection.viem.getPublicClient();
const [deployer] = await deployerConnection.viem.getWalletClients();
const [owner] = await ownerConnection.viem.getWalletClients();
const ownerAddress = owner.account.address;

if (deployer.account.address.toLowerCase() !== record.deployer.toLowerCase()) {
  throw new Error(`BSC_TESTNET_MNEMONIC is not the deployer ${record.deployer}.`);
}
if (ownerAddress.toLowerCase() !== expected.toLowerCase()) {
  throw new Error(
    `BSC_TESTNET_OWNER_MNEMONIC gives ${ownerAddress}, not ${expected}. Nothing was changed.`
  );
}

const targets = {
  proxies: [record.prices, record.faucet, record.bnbShield, record.pool],
  beacon: record.testTokenBeacon,
  testTokens: TOKENS.filter((token) => token.origin === "test").map(
    (token) => record.tokens[token.key].underlying
  ),
};

console.log(`deployer: ${deployer.account.address}`);
console.log(`owner:    ${ownerAddress}`);

await startHandOver(publicClient, deployer, ownerAddress, targets);

if ((await publicClient.getBalance({ address: ownerAddress })) < OWNER_GAS_MINIMUM) {
  const hash = await deployer.sendTransaction({ to: ownerAddress, value: OWNER_GAS });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error("Sending the owner its gas failed.");
  console.log(`done: sent ${formatEther(OWNER_GAS)} test BNB to the owner for gas`);
}

await finishHandOver(publicClient, owner, deployer.account.address, targets);

const problems = await checkHandOver(publicClient, ownerAddress, deployer.account.address, targets);
if (problems.length > 0) throw new Error(`The hand-over is incomplete:\n${problems.join("\n")}`);

record.owner = ownerAddress;
writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
console.log(
  `Every contract, the beacon and ${targets.testTokens.length} test-token admin roles now belong to ${ownerAddress}.`
);
