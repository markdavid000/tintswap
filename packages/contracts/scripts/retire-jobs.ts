import { readFileSync } from "node:fs";
import hre from "hardhat";
import { getContract, parseAbi } from "viem";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;
type Retired = { key: string; name: string; address: Address };

const PAUSABLE = parseAbi([
  "function owner() view returns (address)",
  "function paused() view returns (bool)",
  "function pause()",
]);
type Deployment = { chainId: number; retired?: Retired[] };

const connection = await hre.network.create();
const { viem, networkName } = connection;
const publicClient = await viem.getPublicClient();
const [owner] = await viem.getWalletClients();
const file = deploymentFile(networkName);
const record = JSON.parse(readFileSync(file, "utf8")) as Deployment;
const chainId = await publicClient.getChainId();
if (record.chainId !== chainId)
  throw new Error(`${file} belongs to chain ${record.chainId}, not ${chainId}`);

for (const retired of record.retired ?? []) {
  const contract = getContract({
    address: retired.address,
    abi: PAUSABLE,
    client: { public: publicClient, wallet: owner },
  });
  const currentOwner = await contract.read.owner();
  if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
    throw new Error(`${retired.name} belongs to ${currentOwner}, not ${owner.account.address}.`);
  }
  if (await contract.read.paused()) {
    console.log(`already paused: ${retired.name} ${retired.address}`);
    continue;
  }
  const hash = await contract.write.pause();
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`Pausing ${retired.name} in ${hash} failed.`);
  console.log(`paused: ${retired.name} ${retired.address}`);
}
