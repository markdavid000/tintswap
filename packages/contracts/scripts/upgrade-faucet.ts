import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { getAddress, isAddress, zeroAddress } from "viem";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Deployment = { owner?: Address; faucet: Address };

const relayerInput = process.env.RELAYER_ADDRESS;
if (!relayerInput || !isAddress(relayerInput) || relayerInput === zeroAddress) {
  throw new Error("Set RELAYER_ADDRESS to the relayer wallet's address.");
}
const relayer = getAddress(relayerInput);

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const publicClient = await connection.viem.getPublicClient();
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;
const faucet = await connection.viem.getContractAt("TintFaucet", record.faucet);

const currentOwner = await faucet.read.owner();
if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
  throw new Error(`The faucet belongs to ${currentOwner}, not ${owner.account.address}.`);
}
if (relayer.toLowerCase() === owner.account.address.toLowerCase()) {
  throw new Error("The relayer must not be the owner wallet. Make a new one with pnpm wallet:new.");
}

if ((await faucet.read.version()) === "1.0.0") {
  await api.upgradeProxy(record.faucet, "TintFaucet", { kind: "uups" });
  console.log("done: faucet upgraded");
}
console.log(`faucet version: ${await faucet.read.version()}`);

if ((await faucet.read.relayer()).toLowerCase() !== relayer.toLowerCase()) {
  const hash = await faucet.write.setRelayer([relayer]);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`setRelayer failed in ${hash}.`);
  console.log(`done: relayer set (${hash})`);
}
console.log(`relayer: ${await faucet.read.relayer()}`);
