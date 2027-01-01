import type { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import type hre from "hardhat";
import { erc20Abi } from "viem";
import { BSC_TESTNET_CHAIN_ID } from "../config/networks.js";
import { OFFICIAL_TOKENS, POOL_FEE_BPS, type OfficialTokenConfig } from "../config/tokens.js";
import { recordSteps } from "./record-steps.js";

type Address = `0x${string}`;
type Connection = Awaited<ReturnType<typeof hre.network.create>>;
type UpgradesApi = Awaited<ReturnType<typeof upgrades>>;

export interface OfficialRecord {
  tokens: Record<string, { underlying: Address; confidential: Address }>;
  prices?: Address;
  bnbPool?: Address;
  configured: string[];
}

export interface OfficialDeploy {
  viem: Connection["viem"];
  api: Pick<UpgradesApi, "deployProxy">;
  owner: Address;
  record: OfficialRecord;
  save: () => void;
  underlying?: (token: OfficialTokenConfig) => Promise<Address>;
  tokens?: readonly OfficialTokenConfig[];
}

export async function deployOfficial({
  viem,
  api,
  owner,
  record,
  save,
  underlying,
  tokens = OFFICIAL_TOKENS,
}: OfficialDeploy): Promise<Address> {
  const publicClient = await viem.getPublicClient();
  const chainId = await publicClient.getChainId();
  const { wait, step, setPrice } = recordSteps(publicClient, record, save);
  const pricesAddress = record.prices;
  if (!pricesAddress) throw new Error("Deploy the prices contract before the BNB Chain pool.");
  const resolve =
    underlying ??
    (async (token: OfficialTokenConfig) =>
      chainId === BSC_TESTNET_CHAIN_ID
        ? token.address
        : (
            await viem.deployContract("MockOfficialToken", [
              token.name,
              token.symbol,
              token.decimals,
            ])
          ).address);

  for (const token of tokens) {
    if (record.tokens[token.key]) continue;
    const address = await resolve(token);
    const decimals = await publicClient.readContract({
      address,
      abi: erc20Abi,
      functionName: "decimals",
    });
    if (decimals !== token.decimals)
      throw new Error(`${token.key} has ${decimals} decimals, not ${token.decimals}.`);
    const wrapper = await viem.deployContract("ConfidentialToken", [
      address,
      token.confidentialName,
      token.confidentialSymbol,
    ]);
    record.tokens[token.key] = { underlying: address, confidential: wrapper.address };
    save();
    console.log(`token: ${token.key}`);
  }

  const poolAddress =
    record.bnbPool ??
    (
      await api.deployProxy("TintSwapPool", [owner, pricesAddress, POOL_FEE_BPS], {
        kind: "uups",
      })
    ).address;
  record.bnbPool = poolAddress;
  save();

  const prices = await viem.getContractAt("TintPrices", pricesAddress);
  const pool = await viem.getContractAt("TintSwapPool", poolAddress);
  for (const token of tokens) {
    const { confidential } = record.tokens[token.key];
    await step(`price:${token.key}`, () => setPrice(prices, confidential, token.price));
    await step(`bnbPool:${token.key}`, async () => {
      await wait(await pool.write.listToken([confidential]));
    });
  }
  return poolAddress;
}
