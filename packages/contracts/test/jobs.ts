import { encodeAbiParameters, keccak256, parseUnits, toHex, type Hex } from "viem";
import {
  connect,
  decrypt,
  deployTestTokens,
  deployWrapper,
  encrypt,
  PRICE,
  type Env,
} from "./fixtures.js";
import { deployPrices, feedId, now, pythUpdate } from "./helpers.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
export const BTC_FEED = feedId(1);
export const HOUR = 3600n;
export const DAY = 24n * HOUR;

export async function setupJobs() {
  const env = await connect();
  const { make } = await deployTestTokens(env);
  const usdt = await make("Test Tether USD", "tUSDT", 6);
  const btc = await make("Test Bitcoin", "tBTC", 8);
  const eur = await make("Test Euro", "tEUR", 6);
  for (const token of [usdt, btc, eur])
    await token.write.grantRole([MINTER_ROLE, env.owner.account.address]);
  const cusdt = await deployWrapper(env, usdt.address, "Confidential Test USDT", "ctUSDT");
  const cbtc = await deployWrapper(env, btc.address, "Confidential Test BTC", "ctBTC");
  const ceur = await deployWrapper(env, eur.address, "Confidential Test EUR", "ctEUR");
  const { prices } = await deployPrices(env, 3n);
  await prices.write.setFixedSource([cusdt.address, PRICE("1")]);
  await prices.write.setFixedSource([ceur.address, PRICE("1.25")]);
  await prices.write.setPythSource([cbtc.address, BTC_FEED, 60n]);
  const owner = env.owner.account.address;
  const poolProxy = await env.api.deployProxy("TintSwapPool", [owner, prices.address, 30], {
    kind: "uups",
  });
  const pool = await env.viem.getContractAt("TintSwapPool", poolProxy.address);
  for (const token of [cusdt, cbtc]) await pool.write.listToken([token.address]);
  const deploy = async <Name extends "TintPlans" | "TintLimitOrders" | "TintProofs">(
    name: Name
  ) => {
    const proxy = await env.api.deployProxy(name, [owner, pool.address], { kind: "uups" });
    return env.viem.getContractAt(name, proxy.address);
  };
  const plans = await deploy("TintPlans");
  const orders = await deploy("TintLimitOrders");
  const proofs = await deploy("TintProofs");
  const s = { env, usdt, btc, eur, cusdt, cbtc, ceur, prices, pool, plans, orders, proofs };
  await give(s, usdt, cusdt, pool.address, parseUnits("100000", 6));
  await give(s, btc, cbtc, pool.address, parseUnits("1", 8));
  return s;
}

export type Jobs = Awaited<ReturnType<typeof setupJobs>>;
type Underlying = Jobs["usdt"];
export type Wrapper = Jobs["cusdt"];
export type Account = Env["alice"]["account"];

export async function give(
  s: { env: Env },
  token: Underlying,
  wrapper: Wrapper,
  to: Hex,
  amount: bigint
) {
  await token.write.mint([s.env.owner.account.address, amount]);
  await token.write.approve([wrapper.address, amount]);
  await wrapper.write.wrap([to, amount]);
}

export async function balance(s: Jobs, wrapper: Wrapper, who: Hex) {
  const handle = await wrapper.read.confidentialBalanceOf([who]);
  if (BigInt(handle) === 0n) return 0n;
  return decrypt(s.env, handle, wrapper.address, who);
}

export async function bitcoinUpdate(s: Jobs, usd = "50000") {
  return pythUpdate(BTC_FEED, PRICE(usd), -8, await now(s.env));
}

export async function setBitcoin(s: Jobs, usd = "50000") {
  const update = await bitcoinUpdate(s, usd);
  await s.prices.write.updatePyth([[update]], {
    value: await s.prices.read.pythUpdateFee([[update]]),
  });
}

export type PlanTerms = {
  tokenOut: Hex;
  interval: bigint;
  endsAt: bigint;
  amountPerRun: bigint;
};

export async function planData(s: Jobs, account: Account, terms: PlanTerms) {
  const input = await encrypt(s.env, terms.amountPerRun, s.plans.address, account.address);
  return encodeAbiParameters(
    [
      {
        type: "tuple",
        components: [
          { name: "tokenOut", type: "address" },
          { name: "interval", type: "uint64" },
          { name: "endsAt", type: "uint64" },
          { name: "amountPerRun", type: "bytes32" },
          { name: "proof", type: "bytes" },
        ],
      },
    ],
    [
      {
        tokenOut: terms.tokenOut,
        interval: terms.interval,
        endsAt: terms.endsAt,
        amountPerRun: input.externalEuint64,
        proof: input.inputProof,
      },
    ]
  );
}

export type OrderTerms = {
  tokenOut: Hex;
  side: 0 | 1;
  expiresAt: bigint;
  limitPrice: bigint;
};

export async function orderData(s: Jobs, account: Account, terms: OrderTerms) {
  const input = await encrypt(s.env, terms.limitPrice, s.orders.address, account.address);
  return encodeAbiParameters(
    [
      {
        type: "tuple",
        components: [
          { name: "limitPrice", type: "bytes32" },
          { name: "tokenOut", type: "address" },
          { name: "expiresAt", type: "uint64" },
          { name: "side", type: "uint8" },
          { name: "proof", type: "bytes" },
        ],
      },
    ],
    [
      {
        limitPrice: input.externalEuint64,
        tokenOut: terms.tokenOut,
        expiresAt: terms.expiresAt,
        side: terms.side,
        proof: input.inputProof,
      },
    ]
  );
}

export async function fund(
  s: Jobs,
  wrapper: Wrapper,
  account: Account,
  to: Hex,
  amount: bigint,
  data: Hex
) {
  const input = await encrypt(s.env, amount, wrapper.address, account.address);
  return wrapper.write.confidentialTransferAndCall(
    [to, input.externalEuint64, input.inputProof, data],
    { account }
  );
}
