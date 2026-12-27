import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { keccak256, parseEther, parseUnits, toHex } from "viem";
import { BSC_TESTNET, type ExternalContracts } from "../config/networks.js";
import { FAUCET, POOL_FEE_BPS, TOKENS, type TokenConfig } from "../config/tokens.js";

type Address = `0x${string}`;
type TokenRecord = { underlying: Address; confidential: Address };
type Deployment = {
  chainId: number;
  deployer: Address;
  startBlock: string;
  testTokenBeacon?: Address;
  tokens: Record<string, TokenRecord>;
  prices?: Address;
  faucet?: Address;
  bnbShield?: Address;
  pool?: Address;
  configured: string[];
};

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
const connection = await hre.network.create();
const { viem, networkName } = connection;
const api = await upgrades(hre, connection);
const publicClient = await viem.getPublicClient();
const [deployer] = await viem.getWalletClients();
const chainId = await publicClient.getChainId();
const PUBLIC_TEST_ACCOUNT = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
if (
  chainId === 97 &&
  deployer.account.address.toLowerCase() === PUBLIC_TEST_ACCOUNT.toLowerCase()
) {
  throw new Error(
    "This is Hardhat's public test seed phrase. Run pnpm wallet:new and store your own."
  );
}
const file = `deployments/${networkName}.json`;

const record: Deployment = existsSync(file)
  ? (JSON.parse(readFileSync(file, "utf8")) as Deployment)
  : {
      chainId,
      deployer: deployer.account.address,
      startBlock: (await publicClient.getBlockNumber()).toString(),
      tokens: {},
      configured: [],
    };
if (record.chainId !== chainId)
  throw new Error(`${file} belongs to chain ${record.chainId}, not ${chainId}`);

function save() {
  mkdirSync("deployments", { recursive: true });
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
}

async function wait(hash: Address) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`Transaction ${hash} failed`);
}

async function step(name: string, run: () => Promise<void>) {
  if (record.configured.includes(name)) return;
  await run();
  record.configured.push(name);
  save();
  console.log(`done: ${name}`);
}

async function externals(): Promise<ExternalContracts> {
  if (chainId === 97) return BSC_TESTNET;
  const usdc = await viem.deployContract("MockOpenMintToken");
  const cusdc = await viem.deployContract("ConfidentialToken", [
    usdc.address,
    "Confidential USDC Mock",
    "cUSDCMock",
  ]);
  const wbnb = await viem.deployContract("MockWBNB");
  const pyth = await viem.deployContract("PythMock", [60n, 1n]);
  const feed = async (usd: string, decimals: number) =>
    (await viem.deployContract("MockChainlinkFeed", [decimals, parseUnits(usd, decimals)])).address;
  return {
    usdcMock: usdc.address,
    confidentialUsdcMock: cusdc.address,
    wbnb: wbnb.address,
    pyth: pyth.address,
    chainlink: {
      BNB: await feed("600", 8),
      BTC: await feed("90000", 8),
      ETH: await feed("3000", 8),
      XAU: await feed("3600", 18),
    },
  };
}

const ext = await externals();

async function deployToken(token: TokenConfig, beacon: Address): Promise<TokenRecord> {
  if (token.origin === "zama-usdc")
    return { underlying: ext.usdcMock, confidential: ext.confidentialUsdcMock };
  let underlying = ext.wbnb;
  if (token.origin === "test") {
    const proxy = await api.deployBeaconProxy(beacon, "TestToken", [
      token.name,
      token.symbol,
      token.decimals,
      deployer.account.address,
    ]);
    underlying = proxy.address;
  }
  const wrapper = await viem.deployContract("ConfidentialToken", [
    underlying,
    token.confidentialName,
    token.confidentialSymbol,
  ]);
  return { underlying, confidential: wrapper.address };
}

const beacon = record.testTokenBeacon ?? (await api.deployBeacon("TestToken")).address;
record.testTokenBeacon = beacon;
save();
for (const token of TOKENS) {
  if (record.tokens[token.key]) continue;
  record.tokens[token.key] = await deployToken(token, beacon);
  save();
  console.log(`token: ${token.key}`);
}

const pricesAddress =
  record.prices ??
  (await api.deployProxy("TintPrices", [deployer.account.address, ext.pyth], { kind: "uups" }))
    .address;
record.prices = pricesAddress;
save();
record.faucet ??= (
  await api.deployProxy("TintFaucet", [deployer.account.address, FAUCET.cooldown], { kind: "uups" })
).address;
save();
record.bnbShield ??= (
  await api.deployProxy(
    "BnbShield",
    [deployer.account.address, ext.wbnb, record.tokens.BNB.confidential],
    { kind: "uups" }
  )
).address;
save();
record.pool ??= (
  await api.deployProxy("TintSwapPool", [deployer.account.address, pricesAddress, POOL_FEE_BPS], {
    kind: "uups",
  })
).address;
save();

const prices = await viem.getContractAt("TintPrices", pricesAddress);
const faucet = await viem.getContractAt("TintFaucet", record.faucet);
const pool = await viem.getContractAt("TintSwapPool", record.pool);

for (const token of TOKENS) {
  const { underlying, confidential } = record.tokens[token.key];
  const source = token.price;
  await step(`price:${token.key}`, async () => {
    if (source.kind === "fixed")
      await wait(await prices.write.setFixedSource([confidential, parseUnits(source.usd, 8)]));
    if (source.kind === "chainlink") {
      await wait(
        await prices.write.setChainlinkSource([
          confidential,
          ext.chainlink[source.feed],
          source.maxAge,
        ])
      );
    }
    if (source.kind === "pyth") {
      await wait(await prices.write.setPythSource([confidential, source.priceId, source.maxAge]));
      await wait(
        await prices.write.setPublishedPrice([confidential, parseUnits(source.fallbackUsd, 8)])
      );
    }
  });
  const drop = token.drop;
  if (drop) {
    await step(`faucet:${token.key}`, async () => {
      if (token.origin === "test") {
        const testToken = await viem.getContractAt("TestToken", underlying);
        await wait(await testToken.write.grantRole([MINTER_ROLE, faucet.address]));
      }
      await wait(
        await faucet.write.setDrop([underlying, confidential, parseUnits(drop, token.decimals)])
      );
    });
  }
  await step(`pool:${token.key}`, async () => {
    await wait(await pool.write.listToken([confidential]));
  });
}

await step("faucet:fee-drip", async () => {
  const drip = FAUCET.feeDrip;
  await wait(
    await faucet.write.setFeeDrip([
      parseEther(drip.amount),
      parseEther(drip.dailyCap),
      parseEther(drip.maxRecipientBalance),
    ])
  );
});

console.log(JSON.stringify(record, null, 2));
