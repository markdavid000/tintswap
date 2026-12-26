import type { ContractReturnType } from "@nomicfoundation/hardhat-viem/types";
import type { Env } from "./fixtures.js";

export const ZERO = "0x0000000000000000000000000000000000000000" as const;

export async function now(env: Env) {
  return BigInt(await env.networkHelpers.time.latest());
}

export async function deployPrices(env: Env, pythFee = 1n) {
  const pyth = await env.viem.deployContract("PythMock", [60n, pythFee]);
  const proxy = await env.api.deployProxy("TintPrices", [env.owner.account.address, pyth.address], {
    kind: "uups",
  });
  const prices = await env.viem.getContractAt("TintPrices", proxy.address);
  return { pyth, prices };
}

export async function pythUpdate(
  pyth: ContractReturnType<"PythMock">,
  id: `0x${string}`,
  price: bigint,
  expo: number,
  publishTime: bigint,
  conf = 0n
) {
  return pyth.read.createPriceFeedUpdateData([
    id,
    price,
    conf,
    expo,
    price,
    0n,
    publishTime,
    publishTime - 1n,
  ]);
}
