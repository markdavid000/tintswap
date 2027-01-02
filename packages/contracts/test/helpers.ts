import { concat, type Hex, hexToBigInt, toHex } from "viem";
import type { Env } from "./fixtures.js";

export const ZERO = "0x0000000000000000000000000000000000000000" as const;

export async function now(env: Env) {
  return BigInt(await env.networkHelpers.time.latest());
}

export async function freshTime(env: Env) {
  await env.networkHelpers.mine();
  return now(env);
}

export const PYTH_SIGNER = "0x00000000000000000000000000000000000051a1" as const;

export async function deployPricesWith(env: Env, oracle: Hex) {
  const proxy = await env.api.deployProxy("TintPrices", [env.owner.account.address], {
    kind: "uups",
    constructorArgs: [oracle],
  });
  return env.viem.getContractAt("TintPrices", proxy.address);
}

export async function deployPrices(env: Env, pythFee = 1n) {
  const pyth = await env.viem.deployContract("PythProMock", [pythFee, PYTH_SIGNER]);
  return { pyth, prices: await deployPricesWith(env, pyth.address) };
}

export function feedId(id: number): Hex {
  return toHex(id, { size: 32 });
}

export function proPayload(
  feeds: readonly { id: Hex; price: bigint; expo: number; conf?: bigint }[],
  publishTime: bigint
): Hex {
  const parts: Hex[] = [
    "0x93c7d375",
    toHex(publishTime * 1_000_000n, { size: 8 }),
    "0x03",
    toHex(feeds.length, { size: 1 }),
  ];
  for (const feed of feeds) {
    parts.push(
      toHex(hexToBigInt(feed.id), { size: 4 }),
      "0x03",
      "0x00",
      toHex(BigInt.asUintN(64, feed.price), { size: 8 }),
      "0x04",
      toHex(BigInt.asUintN(16, BigInt(feed.expo)), { size: 2 }),
      "0x05",
      toHex(feed.conf ?? 0n, { size: 8 })
    );
  }
  return concat(parts);
}

export function signed(payload: Hex, signer: Hex = PYTH_SIGNER): Hex {
  return concat([signer, payload]);
}

export function pythUpdate(
  id: Hex,
  price: bigint,
  expo: number,
  publishTime: bigint,
  conf = 0n
): Hex {
  return signed(proPayload([{ id, price, expo, conf }], publishTime));
}
