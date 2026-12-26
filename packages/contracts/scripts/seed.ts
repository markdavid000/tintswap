import { readFileSync } from "node:fs";
import hre from "hardhat";
import { keccak256, parseEther, parseUnits, toHex } from "viem";
import { TOKENS } from "../config/tokens.js";

type Address = `0x${string}`;
type Deployment = {
  tokens: Record<string, { underlying: Address; confidential: Address }>;
  pool: Address;
  faucet: Address;
};

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
const connection = await hre.network.create();
const { viem, networkName } = connection;
const publicClient = await viem.getPublicClient();
const [deployer] = await viem.getWalletClients();
const record = JSON.parse(readFileSync(`deployments/${networkName}.json`, "utf8")) as Deployment;
const bnbSeed = process.env.SEED_BNB ?? "0";

async function wait(hash: Address) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`Transaction ${hash} failed`);
}

for (const token of TOKENS) {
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
    await wait(await usdc.write.mint([deployer.account.address, amount]));
  }
  if (token.origin === "wbnb") {
    const wbnb = await viem.getContractAt("MockWBNB", underlying);
    await wait(await wbnb.write.deposit({ value: amount }));
  }
  await wait(await erc20.write.approve([confidential, amount]));
  const wrapper = await viem.getContractAt("ConfidentialToken", confidential);
  await wait(await wrapper.write.wrap([record.pool, amount]));
  console.log(`seeded ${token.key}: ${token.origin === "wbnb" ? bnbSeed : token.seed}`);
}

const dripFunding = process.env.FUND_FEE_DRIP;
if (dripFunding) {
  await wait(await deployer.sendTransaction({ to: record.faucet, value: parseEther(dripFunding) }));
  console.log(`fee drip funded: ${dripFunding}`);
}
