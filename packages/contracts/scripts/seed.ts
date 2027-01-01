import { readFileSync, writeFileSync } from "node:fs";
import hre from "hardhat";
import { keccak256, parseEther, parseUnits, toHex } from "viem";
import { USDC_MOCK_MAX_MINT, deploymentFile } from "../config/networks.js";
import { TOKENS } from "../config/tokens.js";
import { mintChunks } from "./mint-chunks.js";
import { seedOfficial } from "./seed-official.js";

type Address = `0x${string}`;
type Deployment = {
  tokens: Record<string, { underlying: Address; confidential: Address }>;
  pool: Address;
  faucet: Address;
  bnbPool?: Address;
  seeded?: string[];
};

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
const connection = await hre.network.create();
const { viem, networkName } = connection;
const publicClient = await viem.getPublicClient();
const [deployer] = await viem.getWalletClients();
const file = deploymentFile(networkName);
const record = JSON.parse(readFileSync(file, "utf8")) as Deployment;
const seeded = new Set(record.seeded ?? []);
const bnbSeed = process.env.SEED_BNB ?? "0";

async function wait(hash: Address) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`Transaction ${hash} failed`);
}

for (const token of TOKENS) {
  if (seeded.has(token.key)) continue;
  const { underlying, confidential } = record.tokens[token.key];
  const amount = parseUnits(token.origin === "wbnb" ? bnbSeed : token.seed, token.decimals);
  if (amount === 0n) continue;
  const erc20 = await viem.getContractAt("TestToken", underlying);
  if (token.origin === "test") {
    if (!(await erc20.read.hasRole([MINTER_ROLE, deployer.account.address]))) {
      await wait(await erc20.write.grantRole([MINTER_ROLE, deployer.account.address]));
    }
    await wait(await erc20.write.mint([deployer.account.address, amount]));
  }
  if (token.origin === "zama-usdc") {
    const usdc = await viem.getContractAt("MockOpenMintToken", underlying);
    for (const chunk of mintChunks(amount, USDC_MOCK_MAX_MINT)) {
      await wait(await usdc.write.mint([deployer.account.address, chunk]));
    }
  }
  if (token.origin === "wbnb") {
    const wbnb = await viem.getContractAt("MockWBNB", underlying);
    await wait(await wbnb.write.deposit({ value: amount }));
  }
  await wait(await erc20.write.approve([confidential, amount]));
  const wrapper = await viem.getContractAt("ConfidentialToken", confidential);
  await wait(await wrapper.write.wrap([record.pool, amount]));
  seeded.add(token.key);
  record.seeded = [...seeded];
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`seeded ${token.key}: ${token.origin === "wbnb" ? bnbSeed : token.seed}`);
}

const dripFunding = process.env.FUND_FEE_DRIP;
if (dripFunding) {
  await wait(await deployer.sendTransaction({ to: record.faucet, value: parseEther(dripFunding) }));
  console.log(`fee drip funded: ${dripFunding}`);
}

if (process.env.SEED_OFFICIAL === "1") {
  for (const { key, amount } of await seedOfficial(viem, record)) {
    console.log(`seeded the BNB Chain pool with ${key}: ${amount} base units`);
  }
}
