import { network } from "hardhat";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { parseUnits } from "viem";

export const DAY = 24n * 60n * 60n;
export const PRICE = (usd: string) => parseUnits(usd, 8);

export async function connect() {
  const connection = await network.create();
  const api = await upgrades(hre, connection);
  const { viem, fhevm, networkHelpers } = connection;
  const [owner, alice, bob, carol] = await viem.getWalletClients();
  return { connection, api, viem, fhevm, networkHelpers, owner, alice, bob, carol };
}

export type Env = Awaited<ReturnType<typeof connect>>;

export async function deployTestTokens(env: Env) {
  const beacon = await env.api.deployBeacon("TestToken");
  const make = async (name: string, symbol: string, decimals: number) => {
    const proxy = await env.api.deployBeaconProxy(beacon.address, "TestToken", [
      name,
      symbol,
      decimals,
      env.owner.account.address,
    ]);
    return env.viem.getContractAt("TestToken", proxy.address);
  };
  return { beacon, make };
}

export async function deployWrapper(
  env: Env,
  underlying: `0x${string}`,
  name: string,
  symbol: string
) {
  return env.viem.deployContract("ConfidentialToken", [underlying, name, symbol]);
}

export async function decrypt(
  env: Env,
  handle: `0x${string}`,
  contract: `0x${string}`,
  user: `0x${string}`
) {
  return env.fhevm.helpers.decryptUint64({
    euint64: handle,
    contractAddress: contract,
    userAddress: user,
  });
}

export async function encrypt(
  env: Env,
  value: bigint,
  contract: `0x${string}`,
  user: `0x${string}`
) {
  return env.fhevm.helpers.encryptUint64({ value, contractAddress: contract, userAddress: user });
}

export async function encryptMany(
  env: Env,
  values: bigint[],
  contract: `0x${string}`,
  user: `0x${string}`
) {
  const result = await env.fhevm.client.encryptValues({
    values: values.map((value) => ({ type: "euint64" as const, value })),
    contractAddress: contract,
    userAddress: user,
  });
  return { handles: [...result.encryptedValues], inputProof: result.inputProof };
}
