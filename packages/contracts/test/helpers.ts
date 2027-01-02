import type { Hex, LocalAccount } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { encodePriceUpdate, priceBatchTypes, priceDomain } from "../exports/signed-prices.js";
import type { Env } from "./fixtures.js";

export const ZERO = "0x0000000000000000000000000000000000000000" as const;

export const PRICE_SIGNER = privateKeyToAccount(
  "0x1111111111111111111111111111111111111111111111111111111111111111"
);
export const OTHER_SIGNER = privateKeyToAccount(
  "0x2222222222222222222222222222222222222222222222222222222222222222"
);

export async function now(env: Env) {
  return BigInt(await env.networkHelpers.time.latest());
}

export async function freshTime(env: Env) {
  await env.networkHelpers.mine();
  return now(env);
}

export async function deployPrices(env: Env, signer: Hex = PRICE_SIGNER.address) {
  const proxy = await env.api.deployProxy("TintPrices", [env.owner.account.address], {
    kind: "uups",
  });
  const prices = await env.viem.getContractAt("TintPrices", proxy.address);
  await prices.write.initializeSignedPrices([signer]);
  return { prices };
}

export interface FeedSettings {
  maxAge?: bigint;
  spreadBps?: number;
  maxMoveBps?: number;
  maxSourceAge?: number;
}

type PricesContract = Awaited<ReturnType<typeof deployPrices>>["prices"];

export async function setSigned(
  prices: PricesContract,
  token: Hex,
  feedId: number,
  settings: FeedSettings = {}
) {
  await prices.write.setSignedSource([
    token,
    feedId,
    settings.maxAge ?? 60n,
    settings.spreadBps ?? 1,
    settings.maxMoveBps ?? 5000,
    settings.maxSourceAge ?? 3600,
  ]);
}

export interface PriceEntry {
  feedId: number;
  price: bigint;
  sourceTime?: bigint;
}

export interface SignOptions {
  account?: LocalAccount;
  chainId?: number;
  verifyingContract?: Hex;
}

export async function signedUpdate(
  env: Env,
  prices: { address: Hex },
  entries: readonly PriceEntry[],
  publishTime: bigint,
  options: SignOptions = {}
): Promise<Hex> {
  const account = options.account ?? PRICE_SIGNER;
  const chainId = options.chainId ?? (await (await env.viem.getPublicClient()).getChainId());
  const full = entries.map((entry) => ({
    feedId: entry.feedId,
    price: entry.price,
    sourceTime: entry.sourceTime ?? publishTime,
  }));
  const signature = await account.signTypedData({
    domain: priceDomain(chainId, options.verifyingContract ?? prices.address),
    types: priceBatchTypes,
    primaryType: "PriceBatch",
    message: { publishTime, entries: full },
  });
  return encodePriceUpdate(publishTime, full, signature);
}

export function spreadFor(price: bigint, conf: bigint): number {
  return conf === 0n ? 1 : Number((conf * 10_000n) / price);
}
