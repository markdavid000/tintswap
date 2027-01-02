import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keccak256, parseEventLogs, parseUnits, toHex } from "viem";
import { OFFICIAL_TOKENS, POOL_FEE_BPS, SIGNED_MAX_AGE } from "../../config/tokens.js";
import { deployOfficial, type OfficialRecord } from "../../scripts/deploy-official.js";
import { seedOfficial } from "../../scripts/seed-official.js";
import {
  connect,
  decrypt,
  deployTestTokens,
  deployWrapper,
  encrypt,
  encryptMany,
  PRICE,
  type Env,
} from "../fixtures.js";
import { deployPrices, freshTime, signedUpdate } from "../helpers.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
const FAR_FUTURE = 2n ** 47n;
const FIXED = 1;
const SIGNED = 3;

function official(key: string) {
  const token = OFFICIAL_TOKENS.find((entry) => entry.key === key);
  if (!token) throw new Error(`${key} is not an official token.`);
  return token;
}

function feedOf(key: string) {
  const source = official(key).price;
  if (source.kind !== "signed") throw new Error(`${key} has no live feed.`);
  return source.feedId;
}

async function setup() {
  const env = await connect();
  const { prices } = await deployPrices(env);
  const { make } = await deployTestTokens(env);
  const tusdt = await make("TintSwap Tether USD", "tUSDT", 6);
  await tusdt.write.grantRole([MINTER_ROLE, env.owner.account.address]);
  const ctusdt = await deployWrapper(env, tusdt.address, "Confidential TintSwap USDT", "ctUSDT");
  await prices.write.setFixedSource([ctusdt.address, PRICE("1")]);
  const proxy = await env.api.deployProxy(
    "TintSwapPool",
    [env.owner.account.address, prices.address, POOL_FEE_BPS],
    { kind: "uups" }
  );
  const pool = await env.viem.getContractAt("TintSwapPool", proxy.address);
  await pool.write.listToken([ctusdt.address]);
  const record: OfficialRecord = {
    tokens: { USDT: { underlying: tusdt.address, confidential: ctusdt.address } },
    prices: prices.address,
    configured: [],
  };
  let saves = 0;
  const bnbPoolAddress = await deployOfficial({
    viem: env.viem,
    api: env.api,
    owner: env.owner.account.address,
    record,
    save: () => {
      saves += 1;
    },
  });
  const bnbPool = await env.viem.getContractAt("TintSwapPool", bnbPoolAddress);
  const wrapperOf = async (key: string) => {
    const addresses = record.tokens[key];
    if (!addresses) throw new Error(`${key} was not deployed.`);
    return env.viem.getContractAt("ConfidentialToken", addresses.confidential);
  };
  const underlyingOf = async (key: string) => {
    const addresses = record.tokens[key];
    if (!addresses) throw new Error(`${key} was not deployed.`);
    return env.viem.getContractAt("MockOfficialToken", addresses.underlying);
  };
  return {
    env,
    prices,
    pool,
    bnbPool,
    tusdt,
    ctusdt,
    record,
    saves: () => saves,
    wrapperOf,
    underlyingOf,
  };
}

type Setup = Awaited<ReturnType<typeof setup>>;
type Wrapper = Awaited<ReturnType<Setup["wrapperOf"]>>;

async function hold(s: Setup, key: string, to: `0x${string}`, amount: bigint) {
  const token = await s.underlyingOf(key);
  const wrapper = await s.wrapperOf(key);
  await token.write.mint([s.env.owner.account.address, amount]);
  await token.write.approve([wrapper.address, amount]);
  await wrapper.write.wrap([to, amount]);
}

async function balance(env: Env, wrapper: Wrapper, who: `0x${string}`) {
  const handle = await wrapper.read.confidentialBalanceOf([who]);
  if (BigInt(handle) === 0n) return 0n;
  return decrypt(env, handle, wrapper.address, who);
}

async function freshPrices(env: Env, prices: { address: `0x${string}` }) {
  return [
    await signedUpdate(
      env,
      prices,
      [
        { feedId: feedOf("BSC_USDT"), price: PRICE("1") },
        { feedId: feedOf("BSC_BTCB"), price: PRICE("50000") },
      ],
      await freshTime(env)
    ),
  ];
}

async function swapIn(
  s: Setup,
  pool: Setup["pool"],
  from: Wrapper,
  to: Wrapper,
  amount: bigint,
  updates: `0x${string}`[] = []
) {
  const account = s.env.alice.account;
  const fromFirst = BigInt(from.address) < BigInt(to.address);
  const [tokenA, tokenB] = fromFirst ? [from, to] : [to, from];
  const amounts = fromFirst ? [amount, 0n] : [0n, amount];
  const input = await encryptMany(s.env, [...amounts, 0n, 0n], pool.address, account.address);
  const [amountA, amountB, minOutA, minOutB] = input.handles;
  return pool.write.swap(
    [
      {
        tokenA: tokenA.address,
        tokenB: tokenB.address,
        amountA,
        amountB,
        minOutA,
        minOutB,
        deadline: FAR_FUTURE,
      },
      input.inputProof,
      updates,
    ],
    { account }
  );
}

void describe("deploying the hidden BNB Chain tokens and their pool", async () => {
  const s = await setup();
  const { env, record, bnbPool, pool, prices } = s;

  void it("gives each official token a hidden version over the right token", async () => {
    for (const token of OFFICIAL_TOKENS) {
      const wrapper = await s.wrapperOf(token.key);
      const underlying = await s.underlyingOf(token.key);
      assert.equal(await wrapper.read.symbol(), token.confidentialSymbol);
      assert.equal(await wrapper.read.name(), token.confidentialName);
      assert.equal(await wrapper.read.decimals(), 6);
      assert.equal(
        (await wrapper.read.underlying()).toLowerCase(),
        underlying.address.toLowerCase()
      );
      assert.equal(await underlying.read.symbol(), token.symbol);
    }
  });

  void it("creates a second pool that shares the prices and lists only official tokens", async () => {
    assert.equal((await bnbPool.read.prices()).toLowerCase(), prices.address.toLowerCase());
    assert.equal(await bnbPool.read.feeBps(), POOL_FEE_BPS);
    assert.equal(
      (await bnbPool.read.owner()).toLowerCase(),
      env.owner.account.address.toLowerCase()
    );
    const listed = (await bnbPool.read.listedTokens()).map((token) => token.toLowerCase()).sort();
    const expected = OFFICIAL_TOKENS.map((token) => {
      const addresses = record.tokens[token.key];
      if (!addresses) throw new Error(`${token.key} was not deployed.`);
      return addresses.confidential.toLowerCase();
    }).sort();
    assert.deepEqual(listed, expected);
    assert.equal(await bnbPool.read.isListed([s.ctusdt.address]), false);
    for (const token of OFFICIAL_TOKENS) {
      const wrapper = await s.wrapperOf(token.key);
      assert.equal(await pool.read.isListed([wrapper.address]), false);
    }
  });

  void it("prices BUSD at a fixed dollar and the rest from their live feeds", async () => {
    for (const token of OFFICIAL_TOKENS) {
      const wrapper = await s.wrapperOf(token.key);
      const source = await prices.read.sourceOf([wrapper.address]);
      if (token.price.kind === "fixed") {
        assert.equal(source.kind, FIXED);
        assert.equal(source.fixedPrice, PRICE(token.price.usd));
      } else {
        assert.equal(source.kind, SIGNED);
        assert.equal(BigInt(source.feedId), BigInt(token.price.feedId));
        assert.equal(source.maxAge, SIGNED_MAX_AGE);
        const feed = await prices.read.signedFeedOf([token.price.feedId]);
        assert.equal(feed.spreadBps, token.price.spreadBps);
      }
    }
    assert.equal(official("BSC_BUSD").price.kind, "fixed");
  });

  void it("records every step and does nothing twice when run again", async () => {
    const before = JSON.stringify(record);
    const saved = s.saves();
    for (const token of OFFICIAL_TOKENS) {
      assert.ok(record.configured.includes(`price:${token.key}`));
      assert.ok(record.configured.includes(`bnbPool:${token.key}`));
      assert.equal(record.configured.includes(`pool:${token.key}`), false);
      assert.equal(record.configured.includes(`faucet:${token.key}`), false);
    }
    await deployOfficial({
      viem: env.viem,
      api: env.api,
      owner: env.owner.account.address,
      record,
      save: () => undefined,
    });
    assert.equal(JSON.stringify(record), before);
    assert.ok(saved > OFFICIAL_TOKENS.length);
  });

  void it("refuses a token whose decimals are not the ones on record", async () => {
    const wrong = await env.viem.deployContract("MockOfficialToken", ["USDT Token", "USDT", 6]);
    await assert.rejects(
      deployOfficial({
        viem: env.viem,
        api: env.api,
        owner: env.owner.account.address,
        record: { tokens: {}, prices: prices.address, configured: [] },
        save: () => undefined,
        tokens: [official("BSC_USDT")],
        underlying: () => Promise.resolve(wrong.address),
      }),
      /BSC_USDT has 6 decimals, not 18/
    );
  });

  void it("needs the prices contract first", async () => {
    await assert.rejects(
      deployOfficial({
        viem: env.viem,
        api: env.api,
        owner: env.owner.account.address,
        record: { tokens: {}, configured: [] },
        save: () => undefined,
      }),
      /Deploy the prices contract before the BNB Chain pool/
    );
  });
});

void describe("shielding, sending and unshielding an official token", async () => {
  const s = await setup();
  const { env } = s;
  const alice = env.alice.account;
  const bob = env.bob.account;
  const carol = env.carol.account;
  const cusdt = await s.wrapperOf("BSC_USDT");
  const usdt = await s.underlyingOf("BSC_USDT");

  void it("shields whole units and keeps the dust in the wallet", async () => {
    const amount = parseUnits("10", 18) + 7n;
    await usdt.write.mint([alice.address, amount]);
    await usdt.write.approve([cusdt.address, amount], { account: alice });
    await cusdt.write.wrap([alice.address, amount], { account: alice });
    assert.equal(await balance(env, cusdt, alice.address), 10_000_000n);
    assert.equal(await usdt.read.balanceOf([alice.address]), 7n);
  });

  void it("sends a hidden amount that only the sender and receiver can read", async () => {
    const input = await encrypt(env, 4_000_000n, cusdt.address, alice.address);
    await cusdt.write.confidentialTransfer([bob.address, input.externalEuint64, input.inputProof], {
      account: alice,
    });
    const handle = await cusdt.read.confidentialBalanceOf([bob.address]);
    assert.equal(await decrypt(env, handle, cusdt.address, bob.address), 4_000_000n);
    await assert.rejects(decrypt(env, handle, cusdt.address, carol.address));
    await assert.rejects(decrypt(env, handle, cusdt.address, alice.address));
  });

  void it("unshields back to the official token", async () => {
    const input = await encrypt(env, 1_500_000n, cusdt.address, bob.address);
    const hash = await cusdt.write.unwrap(
      [bob.address, bob.address, input.externalEuint64, input.inputProof],
      { account: bob }
    );
    const receipt = await (await env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
    const [requested] = parseEventLogs({
      abi: cusdt.abi,
      logs: receipt.logs,
      eventName: "UnwrapRequested",
    });
    const requestId = requested.args.unwrapRequestId;
    const { clearValue, checkSignaturesArgs } =
      await env.fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: requestId });
    await cusdt.write.finalizeUnwrap([requestId, clearValue, checkSignaturesArgs.decryptionProof]);
    assert.equal(await usdt.read.balanceOf([bob.address]), parseUnits("1.5", 18));
    assert.equal(await balance(env, cusdt, bob.address), 2_500_000n);
  });
});

void describe("swapping in the BNB Chain pool", async () => {
  const s = await setup();
  const { env, bnbPool, pool, ctusdt, tusdt } = s;
  const alice = env.alice.account;
  const carol = env.carol.account;
  const cusdt = await s.wrapperOf("BSC_USDT");
  const cbtcb = await s.wrapperOf("BSC_BTCB");
  const usdt = await s.underlyingOf("BSC_USDT");
  const btcb = await s.underlyingOf("BSC_BTCB");
  const owner = env.owner.account.address;
  await usdt.write.mint([owner, parseUnits("100", 18) + 5n]);
  await btcb.write.mint([owner, parseUnits("0.01", 18)]);
  const seeded = await seedOfficial(env.viem, s.record);
  await hold(s, "BSC_USDT", alice.address, parseUnits("1000", 18));
  await tusdt.write.mint([owner, parseUnits("1000", 6)]);
  await tusdt.write.approve([ctusdt.address, parseUnits("1000", 6)]);
  await ctusdt.write.wrap([alice.address, parseUnits("1000", 6)]);
  for (const token of [cusdt, cbtcb, ctusdt])
    for (const target of [pool, bnbPool])
      await token.write.setOperator([target.address, Number(FAR_FUTURE)], { account: alice });

  void it("seeds the pool with the whole units of official tokens the owner holds", async () => {
    assert.deepEqual(seeded, [
      { key: "BSC_USDT", amount: parseUnits("100", 18) },
      { key: "BSC_BTCB", amount: parseUnits("0.01", 18) },
    ]);
    await bnbPool.write.shareReserve([cbtcb.address]);
    assert.equal(
      await decrypt(env, await bnbPool.read.reserveOf([cbtcb.address]), cbtcb.address, owner),
      10_000n
    );
    assert.equal(await usdt.read.balanceOf([owner]), 5n);
  });

  void it("refuses to seed before the pool exists or a token is deployed", async () => {
    await assert.rejects(
      seedOfficial(env.viem, { tokens: s.record.tokens }),
      /Deploy the BNB Chain pool before seeding it/
    );
    await assert.rejects(
      seedOfficial(env.viem, { tokens: {}, bnbPool: bnbPool.address }),
      /BSC_USDT has no hidden version deployed yet/
    );
  });

  void it("refuses a pair across the two pools in either pool", async () => {
    await env.viem.assertions.revertWithCustomErrorWithArgs(
      swapIn(s, pool, ctusdt, cusdt, 1_000_000n),
      pool,
      "TokenNotListed",
      [cusdt.address]
    );
    await env.viem.assertions.revertWithCustomErrorWithArgs(
      swapIn(s, bnbPool, cusdt, ctusdt, 1_000_000n),
      bnbPool,
      "TokenNotListed",
      [ctusdt.address]
    );
  });

  void it("fills a swap between official tokens, readable only by the swapper", async () => {
    await swapIn(s, bnbPool, cusdt, cbtcb, 5_000_000n, await freshPrices(env, s.prices));
    assert.equal(await balance(env, cbtcb, alice.address), 99n);
    assert.equal(await balance(env, cusdt, alice.address), 995_000_000n);
    const handle = await cbtcb.read.confidentialBalanceOf([alice.address]);
    await assert.rejects(decrypt(env, handle, cbtcb.address, carol.address));
    await assert.rejects(decrypt(env, handle, cbtcb.address, owner));
  });

  void it("returns the whole amount when the pool cannot cover the swap", async () => {
    await swapIn(s, bnbPool, cusdt, cbtcb, 600_000_000n, await freshPrices(env, s.prices));
    assert.equal(await balance(env, cusdt, alice.address), 995_000_000n);
    assert.equal(await balance(env, cbtcb, alice.address), 99n);
  });
});
