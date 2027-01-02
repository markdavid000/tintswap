import { keccak256, parseUnits, toHex, type Hex } from "viem";
import { connect, decrypt, deployTestTokens, deployWrapper, PRICE, type Env } from "./fixtures.js";
import { deployPrices, freshTime, now, setSigned, signedUpdate } from "./helpers.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
export const BTC_FEED = 1;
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
  const { prices } = await deployPrices(env);
  await prices.write.setFixedSource([cusdt.address, PRICE("1")]);
  await prices.write.setFixedSource([ceur.address, PRICE("1.25")]);
  await setSigned(prices, cbtc.address, BTC_FEED);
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

export async function bitcoinUpdate(s: Jobs, usd = "50000", spreadBps = 1) {
  await setSigned(s.prices, s.cbtc.address, BTC_FEED, { spreadBps });
  return signedUpdate(
    s.env,
    s.prices,
    [{ feedId: BTC_FEED, price: PRICE(usd) }],
    await freshTime(s.env)
  );
}

export async function setBitcoin(s: Jobs, usd = "50000", spreadBps = 1) {
  await s.prices.write.updatePrices([[await bitcoinUpdate(s, usd, spreadBps)]]);
}

export function sorted(s: Jobs, sell: Wrapper, buy: Wrapper) {
  const sellsA = sell.address.toLowerCase() < buy.address.toLowerCase();
  const [tokenA, tokenB] = sellsA ? [sell, buy] : [buy, sell];
  return { tokenA, tokenB, sellsA };
}

async function allowJob(s: Jobs, account: Account, job: Hex, tokens: readonly Wrapper[]) {
  const until = Number(await now(s.env)) + 365 * 24 * 3600;
  for (const token of tokens) {
    if (!(await token.read.isOperator([account.address, job]))) {
      await token.write.setOperator([job, until], { account });
    }
  }
}

async function hiddenInputs(
  s: Jobs,
  account: Account,
  job: Hex,
  values: { a: bigint; b: bigint; sellsA: boolean; extra: bigint },
  from: Account = account
) {
  const result = await s.env.fhevm.client.encryptValues({
    values: [
      { type: "euint64", value: values.a },
      { type: "euint64", value: values.b },
      { type: "ebool", value: values.sellsA },
      { type: "euint64", value: values.extra },
    ],
    contractAddress: job,
    userAddress: from.address,
  });
  const [amountA, amountB, sellsA, extra] = result.encryptedValues;
  return { amountA, amountB, sellsA, extra, proof: result.inputProof };
}

export type Side = {
  sell: Wrapper;
  buy: Wrapper;
  amount: bigint;
  wrongSide?: bigint;
  tokens?: { tokenA: Hex; tokenB: Hex };
  encryptedBy?: Account;
};

function amounts(s: Jobs, side: Side) {
  const { tokenA, tokenB, sellsA } = sorted(s, side.sell, side.buy);
  const wrong = side.wrongSide ?? 0n;
  return {
    tokenA,
    tokenB,
    sellsA,
    a: sellsA ? side.amount : wrong,
    b: sellsA ? wrong : side.amount,
  };
}

export type PlanTerms = { interval: bigint; endsAt: bigint; amountPerRun: bigint };

export async function createPlan(s: Jobs, account: Account, side: Side, terms: PlanTerms) {
  const { tokenA, tokenB, sellsA, a, b } = amounts(s, side);
  await allowJob(s, account, s.plans.address, [tokenA, tokenB]);
  const input = await hiddenInputs(
    s,
    account,
    s.plans.address,
    { a, b, sellsA, extra: terms.amountPerRun },
    side.encryptedBy
  );
  return s.plans.write.create(
    [
      {
        tokenA: side.tokens?.tokenA ?? tokenA.address,
        tokenB: side.tokens?.tokenB ?? tokenB.address,
        interval: terms.interval,
        endsAt: terms.endsAt,
        amountA: input.amountA,
        amountB: input.amountB,
        sellsA: input.sellsA,
        amountPerRun: input.extra,
        proof: input.proof,
      },
    ],
    { account }
  );
}

export type OrderTerms = { expiresAt: bigint; limitPrice: bigint };

export async function createOrder(s: Jobs, account: Account, side: Side, terms: OrderTerms) {
  const { tokenA, tokenB, sellsA, a, b } = amounts(s, side);
  await allowJob(s, account, s.orders.address, [tokenA, tokenB]);
  const input = await hiddenInputs(
    s,
    account,
    s.orders.address,
    { a, b, sellsA, extra: terms.limitPrice },
    side.encryptedBy
  );
  return s.orders.write.create(
    [
      {
        tokenA: side.tokens?.tokenA ?? tokenA.address,
        tokenB: side.tokens?.tokenB ?? tokenB.address,
        expiresAt: terms.expiresAt,
        amountA: input.amountA,
        amountB: input.amountB,
        sellsA: input.sellsA,
        limitPrice: input.extra,
        proof: input.proof,
      },
    ],
    { account }
  );
}

export async function decryptFlag(s: Jobs, handle: Hex, contract: Hex, who: Hex) {
  return s.env.fhevm.helpers.decryptBool({
    ebool: handle,
    contractAddress: contract,
    userAddress: who,
  });
}

export async function traceOf(s: Jobs, hash: Hex) {
  const client = await s.env.viem.getPublicClient();
  const receipt = await client.waitForTransactionReceipt({ hash });
  return receipt.logs.map((log) => [log.address.toLowerCase(), log.topics[0]].join(":"));
}
