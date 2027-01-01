import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeFunctionData, keccak256, parseEventLogs, parseUnits, toHex } from "viem";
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
import { deployPrices, feedId, freshTime, now, pythUpdate, ZERO } from "../helpers.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
const TSLA = feedId(1435);
const BTC = feedId(1);
const FAR_FUTURE = 2n ** 47n;
const MAX_HCU_PER_TX = 20_000_000;
const MAX_HCU_DEPTH_PER_TX = 5_000_000;

async function setup() {
  const env = await connect();
  const { make } = await deployTestTokens(env);
  const usdt = await make("Test Tether USD", "tUSDT", 6);
  const btc = await make("Test Bitcoin", "tBTC", 8);
  const tsla = await make("Test Tesla Stock", "tTSLA", 18);
  for (const token of [usdt, btc, tsla])
    await token.write.grantRole([MINTER_ROLE, env.owner.account.address]);
  const cusdt = await deployWrapper(env, usdt.address, "Confidential Test USDT", "ctUSDT");
  const cbtc = await deployWrapper(env, btc.address, "Confidential Test BTC", "ctBTC");
  const ctsla = await deployWrapper(env, tsla.address, "Confidential Test Tesla", "ctTSLA");
  const { prices } = await deployPrices(env, 3n);
  await prices.write.setFixedSource([cusdt.address, PRICE("1")]);
  await prices.write.setPythSource([cbtc.address, BTC, 60n]);
  await prices.write.setPythSource([ctsla.address, TSLA, 60n]);
  const proxy = await env.api.deployProxy(
    "TintSwapPool",
    [env.owner.account.address, prices.address, 30],
    {
      kind: "uups",
    }
  );
  const pool = await env.viem.getContractAt("TintSwapPool", proxy.address);
  for (const token of [cusdt, cbtc, ctsla]) await pool.write.listToken([token.address]);
  return { env, usdt, btc, tsla, cusdt, cbtc, ctsla, prices, pool };
}

type Setup = Awaited<ReturnType<typeof setup>>;
type Underlying = Setup["usdt"];
type Wrapper = Setup["cusdt"];

async function give(
  env: Env,
  token: Underlying,
  wrapper: Wrapper,
  to: `0x${string}`,
  amount: bigint
) {
  await token.write.mint([env.owner.account.address, amount]);
  await token.write.approve([wrapper.address, amount]);
  await wrapper.write.wrap([to, amount]);
}

async function reserve(s: Setup, wrapper: Wrapper) {
  await s.pool.write.shareReserve([wrapper.address]);
  return decrypt(
    s.env,
    await s.pool.read.reserveOf([wrapper.address]),
    wrapper.address,
    s.env.owner.account.address
  );
}

async function balance(s: Setup, wrapper: Wrapper, who: `0x${string}`) {
  const handle = await wrapper.read.confidentialBalanceOf([who]);
  if (BigInt(handle) === 0n) return 0n;
  return decrypt(s.env, handle, wrapper.address, who);
}

type SwapOptions = {
  minOut?: bigint;
  account?: Setup["env"]["alice"]["account"];
  deadline?: bigint;
  value?: bigint;
  updates?: `0x${string}`[];
  reverse?: { amount: bigint; minOut?: bigint };
};

async function request(
  s: Setup,
  from: Wrapper,
  to: Wrapper,
  amount: bigint,
  options: SwapOptions = {}
) {
  const account = options.account ?? s.env.alice.account;
  const fromFirst = BigInt(from.address) < BigInt(to.address);
  const [tokenA, tokenB] = fromFirst ? [from, to] : [to, from];
  const back = options.reverse ?? { amount: 0n };
  const amounts = fromFirst ? [amount, back.amount] : [back.amount, amount];
  const minOuts = fromFirst
    ? [back.minOut ?? 0n, options.minOut ?? 0n]
    : [options.minOut ?? 0n, back.minOut ?? 0n];
  const input = await encryptMany(s.env, [...amounts, ...minOuts], s.pool.address, account.address);
  const [amountA, amountB, minOutA, minOutB] = input.handles;
  return {
    args: [
      {
        tokenA: tokenA.address,
        tokenB: tokenB.address,
        amountA,
        amountB,
        minOutA,
        minOutB,
        deadline: options.deadline ?? FAR_FUTURE,
      },
      input.inputProof,
      options.updates ?? [],
    ] as const,
    account,
  };
}

async function refreshBitcoin(s: Setup, usd = "50000", conf = 0n) {
  const update = pythUpdate(BTC, PRICE(usd), -8, await freshTime(s.env), conf);
  await s.prices.write.updatePyth([[update]], {
    value: await s.prices.read.pythUpdateFee([[update]]),
  });
}

async function swap(
  s: Setup,
  from: Wrapper,
  to: Wrapper,
  amount: bigint,
  options: SwapOptions = {}
) {
  const { args, account } = await request(s, from, to, amount, options);
  if (options.updates === undefined) await refreshBitcoin(s);
  return s.pool.write.swap(args, { account, value: options.value ?? 0n });
}

async function transfersTo(s: Setup, hash: `0x${string}`, who: `0x${string}`) {
  const receipt = await (await s.env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
  const logs = parseEventLogs({
    abi: s.cusdt.abi,
    logs: receipt.logs,
    eventName: "ConfidentialTransfer",
  });
  return logs
    .filter((log) => log.args.to.toLowerCase() === who.toLowerCase())
    .map((log) => log.address.toLowerCase())
    .sort();
}

void describe("TintSwapPool", async () => {
  const s = await setup();
  const { env, pool, cusdt, cbtc, usdt, btc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  await give(env, btc, cbtc, pool.address, parseUnits("1", 8));
  await give(env, usdt, cusdt, pool.address, parseUnits("100000", 6));
  await give(env, usdt, cusdt, alice.address, parseUnits("5000", 6));
  for (const token of [cusdt, cbtc, s.ctsla])
    await token.write.setOperator([pool.address, Number(FAR_FUTURE)], { account: alice });

  void it("swaps at the listed prices minus the fee, and only the swapper can read the result", async () => {
    await swap(s, cusdt, cbtc, parseUnits("1000", 6));
    assert.equal(await balance(s, cbtc, alice.address), 19_940n);
    assert.equal(await balance(s, cusdt, alice.address), parseUnits("4000", 6));
    const handle = await cbtc.read.confidentialBalanceOf([alice.address]);
    await assert.rejects(decrypt(env, handle, cbtc.address, bob.address));
    await assert.rejects(decrypt(env, handle, cbtc.address, env.owner.account.address));
  });

  void it("looks the same on chain whichever way the swap goes", async () => {
    const buy = await swap(s, cusdt, cbtc, parseUnits("10", 6));
    const sell = await swap(s, cbtc, cusdt, 100n);
    const client = await env.viem.getPublicClient();
    const events = [];
    for (const hash of [buy, sell]) {
      const receipt = await client.waitForTransactionReceipt({ hash });
      const [event] = parseEventLogs({ abi: pool.abi, logs: receipt.logs, eventName: "Swapped" });
      events.push(event.args);
    }
    assert.deepEqual(events[0], events[1]);
    assert.deepEqual(Object.keys(events[0]).sort(), ["tokenA", "tokenB", "user"]);
    assert.deepEqual(
      await transfersTo(s, buy, alice.address),
      await transfersTo(s, sell, alice.address)
    );
    assert.equal((await transfersTo(s, buy, alice.address)).length, 2);
    assert.equal(await balance(s, cbtc, alice.address), 19_940n + 199n - 100n);
    assert.equal(await balance(s, cusdt, alice.address), parseUnits("3990", 6) + 4_985_000n);
  });

  void it("moves the reserves by exactly the swapped amounts", async () => {
    assert.equal(await reserve(s, cusdt), parseUnits("101010", 6) - 4_985_000n);
    assert.equal(await reserve(s, cbtc), 1_000_000n - 19_940n - 199n + 100n);
  });

  void it("swaps nothing when the amount is more than the swapper holds", async () => {
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    await swap(s, cusdt, cbtc, parseUnits("999999", 6));
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
  });

  void it("returns the input and pays nothing when the result is below the swapper's minimum", async () => {
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    await swap(s, cusdt, cbtc, parseUnits("1000", 6), { minOut: 19_941n });
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    await swap(s, cusdt, cbtc, parseUnits("1000", 6), { minOut: 19_940n });
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 19_940n);
  });

  void it("returns the input and pays nothing when the pool cannot cover the swap", async () => {
    await give(env, usdt, cusdt, alice.address, parseUnits("100000", 6));
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    await swap(s, cusdt, cbtc, parseUnits("100000", 6));
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
  });

  void it("fills both directions in one swap", async () => {
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    await swap(s, cusdt, cbtc, parseUnits("1000", 6), { reverse: { amount: 1000n } });
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 19_940n - 1000n);
    assert.equal(
      await balance(s, cusdt, alice.address),
      usdtBefore - parseUnits("1000", 6) + 49_850_000n
    );
  });

  void it("refuses expired swaps, pairs out of order and unlisted tokens", async () => {
    const t = await now(env);
    await assertions.revertWithCustomErrorWithArgs(
      swap(s, cusdt, cbtc, 1n, { deadline: t - 1n }),
      pool,
      "Expired",
      [t - 1n]
    );
    const { args } = await request(s, cusdt, cbtc, 1n);
    const flipped = { ...args[0], tokenA: args[0].tokenB, tokenB: args[0].tokenA };
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap([flipped, args[1], args[2]], { account: alice }),
      pool,
      "UnorderedPair",
      [flipped.tokenA, flipped.tokenB]
    );
    const same = { ...args[0], tokenB: args[0].tokenA };
    await assertions.revertWithCustomError(
      pool.write.swap([same, args[1], args[2]], { account: alice }),
      pool,
      "UnorderedPair"
    );
    const lowest = "0x0000000000000000000000000000000000000001" as const;
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap([{ ...args[0], tokenA: lowest, tokenB: cbtc.address }, args[1], args[2]], {
        account: alice,
      }),
      pool,
      "TokenNotListed",
      [lowest]
    );
    for (const [x, y] of [cusdt, cbtc, s.ctsla].map(
      (listed) => [usdt.address, listed.address] as const
    )) {
      const [tokenA, tokenB] = BigInt(x) < BigInt(y) ? [x, y] : [y, x];
      await assertions.revertWithCustomErrorWithArgs(
        pool.write.swap([{ ...args[0], tokenA, tokenB }, args[1], args[2]], { account: alice }),
        pool,
        "TokenNotListed",
        [usdt.address]
      );
    }
  });

  void it("takes hidden amounts from a caller only when the caller may read them", async () => {
    await give(env, usdt, cusdt, bob.address, 1_000_000n);
    const own = await cusdt.read.confidentialBalanceOf([alice.address]);
    const other = await cusdt.read.confidentialBalanceOf([bob.address]);
    const [tokenA, tokenB] =
      BigInt(cusdt.address) < BigInt(cbtc.address) ? [cusdt, cbtc] : [cbtc, cusdt];
    const fields = ["amountA", "amountB", "minOutA", "minOutB"] as const;
    for (const field of fields) {
      const request = {
        tokenA: tokenA.address,
        tokenB: tokenB.address,
        deadline: FAR_FUTURE,
        amountA: own,
        amountB: own,
        minOutA: own,
        minOutB: own,
        [field]: other,
      };
      await assertions.revertWithCustomErrorWithArgs(
        pool.write.swapEncrypted([request, []], { account: alice }),
        pool,
        "HandleNotAllowed",
        [other]
      );
    }
    await pool.write.pause();
    await assertions.revertWithCustomError(
      pool.write.swapEncrypted(
        [
          {
            tokenA: tokenA.address,
            tokenB: tokenB.address,
            deadline: FAR_FUTURE,
            amountA: own,
            amountB: own,
            minOutA: own,
            minOutB: own,
          },
          [],
        ],
        { account: alice }
      ),
      pool,
      "EnforcedPause"
    );
    await pool.write.unpause();
  });

  void it("refuses a price more than a minute old", async () => {
    await refreshBitcoin(s);
    await env.networkHelpers.time.increase(61);
    const { args } = await request(s, cusdt, cbtc, 1n, { updates: [] });
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap(args, { account: alice }),
      s.prices,
      "PriceUnavailable",
      [cbtc.address]
    );
  });

  void it("refreshes a stock price in the same swap, charges Pyth's fee and refunds the rest", async () => {
    await give(env, s.tsla, s.ctsla, pool.address, parseUnits("100", 18));
    const update = pythUpdate(TSLA, 41_234_000n, -5, await freshTime(env));
    const fee = await s.prices.read.pythUpdateFee([[update]]);
    const tslaBefore = await balance(s, s.ctsla, alice.address);
    await assertions.revertWithCustomErrorWithArgs(
      swap(s, cusdt, s.ctsla, parseUnits("412.34", 6), { updates: [update], value: fee - 1n }),
      pool,
      "UpdateFeeTooLow",
      [fee - 1n, fee]
    );
    const client = await env.viem.getPublicClient();
    const before = await client.getBalance({ address: alice.address });
    const hash = await swap(s, cusdt, s.ctsla, parseUnits("412.34", 6), {
      updates: [update],
      value: fee + 1000n,
    });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const after = await client.getBalance({ address: alice.address });
    assert.equal(before - after - receipt.gasUsed * receipt.effectiveGasPrice, fee);
    assert.equal(await balance(s, s.ctsla, alice.address), tslaBefore + 997_000n);
  });

  void it("refunds BNB sent without price updates", async () => {
    const client = await env.viem.getPublicClient();
    const before = await client.getBalance({ address: alice.address });
    const hash = await swap(s, cusdt, cbtc, 1_000_000n, { value: 5000n });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const after = await client.getBalance({ address: alice.address });
    assert.equal(before - after, receipt.gasUsed * receipt.effectiveGasPrice);
  });

  void it("stays inside the protocol's encrypted computation limits", async () => {
    const hash = await swap(s, cusdt, cbtc, 1_000_000n, { reverse: { amount: 10n } });
    const { globalHCU, maxHCUDepth } = await env.fhevm.computeTransactionHCU(hash);
    assert.ok(globalHCU <= MAX_HCU_PER_TX, `swap used ${globalHCU} HCU`);
    assert.ok(maxHCUDepth <= MAX_HCU_DEPTH_PER_TX, `swap reached depth ${maxHCUDepth}`);
  });

  void it("reverts the whole swap when change cannot be returned", async () => {
    const caller = await env.viem.deployContract("RejectingCaller");
    await give(env, usdt, cusdt, caller.address, 1_000_000n);
    for (const token of [cusdt, cbtc])
      await caller.write.forward([
        token.address,
        encodeFunctionData({
          abi: cusdt.abi,
          functionName: "setOperator",
          args: [pool.address, Number(FAR_FUTURE)],
        }),
      ]);
    const input = await encryptMany(env, [1_000_000n, 0n, 0n, 0n], pool.address, caller.address);
    const [x, y] = BigInt(cusdt.address) < BigInt(cbtc.address) ? [cusdt, cbtc] : [cbtc, cusdt];
    const amounts =
      x.address === cusdt.address ? input.handles : [input.handles[1], input.handles[0]];
    const data = encodeFunctionData({
      abi: pool.abi,
      functionName: "swap",
      args: [
        {
          tokenA: x.address,
          tokenB: y.address,
          amountA: amounts[0],
          amountB: amounts[1],
          minOutA: input.handles[2],
          minOutB: input.handles[3],
          deadline: FAR_FUTURE,
        },
        input.inputProof,
        [],
      ],
    });
    await assertions.revertWithCustomError(
      caller.write.forward([pool.address, data], { value: 1n }),
      caller,
      "CallFailed"
    );
    await caller.write.forward([pool.address, data]);
  });
});

void describe("TintSwapPool administration", async () => {
  const s = await setup();
  const { env, pool, cusdt, cbtc, btc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;

  void it("lists only 6-decimal confidential tokens, once, and delists", async () => {
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.listToken([btc.address]),
      pool,
      "UnsupportedDecimals",
      [btc.address, 8]
    );
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.listToken([cbtc.address]),
      pool,
      "TokenAlreadyListed",
      [cbtc.address]
    );
    await assertions.revertWithCustomError(pool.write.listToken([ZERO]), pool, "ZeroAddress");
    await assertions.emitWithArgs(pool.write.delistToken([cbtc.address]), pool, "TokenDelisted", [
      cbtc.address,
    ]);
    assert.equal(await pool.read.isListed([cbtc.address]), false);
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.delistToken([cbtc.address]),
      pool,
      "TokenNotListed",
      [cbtc.address]
    );
    await pool.write.listToken([cbtc.address]);
    assert.equal((await pool.read.listedTokens()).length, 3);
  });

  void it("caps the fee", async () => {
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.setFeeBps([101]),
      pool,
      "FeeTooHigh",
      [101]
    );
    await assertions.emitWithArgs(pool.write.setFeeBps([50]), pool, "FeeSet", [50]);
    assert.equal(await pool.read.feeBps(), 50);
    await assert.rejects(
      env.api.deployProxy("TintSwapPool", [env.owner.account.address, s.prices.address, 101], {
        kind: "uups",
      })
    );
    await assert.rejects(
      env.api.deployProxy("TintSwapPool", [env.owner.account.address, ZERO, 30], { kind: "uups" })
    );
  });

  void it("lets the owner withdraw from a reserve", async () => {
    await give(env, s.usdt, cusdt, pool.address, 1_000_000n);
    const owner = env.owner.account.address;
    const input = await encrypt(env, 400_000n, pool.address, owner);
    await assertions.revertWithCustomError(
      pool.write.withdraw([cusdt.address, input.externalEuint64, input.inputProof, ZERO]),
      pool,
      "ZeroAddress"
    );
    await pool.write.withdraw([
      cusdt.address,
      input.externalEuint64,
      input.inputProof,
      alice.address,
    ]);
    assert.equal(await balance(s, cusdt, alice.address), 400_000n);
    assert.equal(await reserve(s, cusdt), 600_000n);
  });

  void it("keeps everything else owner-only, and pauses swaps", async () => {
    const asAlice = { account: alice };
    for (const call of [
      pool.write.listToken([cusdt.address], asAlice),
      pool.write.delistToken([cusdt.address], asAlice),
      pool.write.setFeeBps([1], asAlice),
      pool.write.shareReserve([cusdt.address], asAlice),
      pool.write.pause(asAlice),
    ]) {
      await assertions.revertWithCustomError(call, pool, "OwnableUnauthorizedAccount");
    }
    await pool.write.pause();
    await assertions.revertWithCustomError(swap(s, cusdt, cbtc, 1n), pool, "EnforcedPause");
    await pool.write.unpause();
  });

  void it("upgrades in place, keeps its state and refuses anyone but the owner", async () => {
    const v2 = await env.viem.deployContract("TintSwapPoolV2Mock");
    await assertions.revertWithCustomError(
      pool.write.upgradeToAndCall([v2.address, "0x"], { account: alice }),
      pool,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      pool.write.upgradeToAndCall([ZERO, "0x"]),
      pool,
      "ZeroAddress"
    );
    await pool.write.upgradeToAndCall([v2.address, "0x"]);
    const upgraded = await env.viem.getContractAt("TintSwapPoolV2Mock", pool.address);
    assert.equal(await upgraded.read.newFeature(), "v2");
    assert.equal(await upgraded.read.feeBps(), 50);
    assert.equal((await upgraded.read.prices()).toLowerCase(), s.prices.address.toLowerCase());
    assert.equal(await reserve(s, cusdt), 600_000n);
    assert.equal(await upgraded.read.version(), "1.3.0");
  });
});

void describe("TintSwapPool price bounds", async () => {
  const s = await setup();
  const { env, pool, prices, cusdt, cbtc, usdt, btc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  await give(env, btc, cbtc, pool.address, parseUnits("1", 8));
  await give(env, usdt, cusdt, pool.address, parseUnits("100000", 6));
  for (const token of [cusdt, cbtc])
    await token.write.setOperator([pool.address, Number(FAR_FUTURE)], { account: alice });

  void it("refuses a price so high that the hidden math could overflow", async () => {
    const highest = await pool.read.MAX_PRICE();
    assert.equal(highest, 2n ** 64n / 10_000n);
    await prices.write.setFixedSource([cusdt.address, highest + 1n]);
    await assertions.revertWithCustomErrorWithArgs(
      swap(s, cusdt, cbtc, 1n),
      pool,
      "PriceOutOfRange",
      [cusdt.address, highest + 1n]
    );
    await prices.write.setFixedSource([cusdt.address, highest]);
    await swap(s, cusdt, cbtc, 0n);
  });
});

async function publicTrace(s: Setup, hash: `0x${string}`) {
  const client = await s.env.viem.getPublicClient();
  const receipt = await client.waitForTransactionReceipt({ hash });
  const names = new Map<string, string>([
    [s.pool.address.toLowerCase(), "pool"],
    [s.cusdt.address.toLowerCase(), "ctUSDT"],
    [s.cbtc.address.toLowerCase(), "ctBTC"],
  ]);
  const transfers = parseEventLogs({
    abi: s.cusdt.abi,
    logs: receipt.logs,
    eventName: "ConfidentialTransfer",
  });
  const [swapped] = parseEventLogs({ abi: s.pool.abi, logs: receipt.logs, eventName: "Swapped" });
  return {
    gas: receipt.gasUsed,
    swapped: swapped.args,
    transfers: transfers.map((log) => ({
      token: names.get(log.address.toLowerCase()) ?? log.address.toLowerCase(),
      from: names.get(log.args.from.toLowerCase()) ?? "swapper",
      to: names.get(log.args.to.toLowerCase()) ?? "swapper",
    })),
    logs: receipt.logs.map((log) => ({
      emitter: names.get(log.address.toLowerCase()) ?? log.address.toLowerCase(),
      event: log.topics[0],
      topics: log.topics.length,
      dataBytes: (log.data.length - 2) / 2,
    })),
  };
}

void describe("TintSwapPool public trace", async () => {
  const s = await setup();
  const { env, pool, cusdt, cbtc, usdt, btc } = s;
  const alice = env.alice.account;
  await give(env, btc, cbtc, pool.address, parseUnits("1", 8));
  await give(env, usdt, cusdt, pool.address, parseUnits("100000", 6));
  await give(env, usdt, cusdt, alice.address, parseUnits("5000", 6));
  for (const token of [cusdt, cbtc])
    await token.write.setOperator([pool.address, Number(FAR_FUTURE)], { account: alice });
  await swap(s, cusdt, cbtc, parseUnits("100", 6));
  await swap(s, cbtc, cusdt, 100n);

  void it("leaves the same public trace for a buy, a sell and a refund", async () => {
    const buy = await publicTrace(s, await swap(s, cusdt, cbtc, parseUnits("250", 6)));
    const sell = await publicTrace(s, await swap(s, cbtc, cusdt, 1_000n));
    const usdtBefore = await balance(s, cusdt, alice.address);
    const refund = await publicTrace(
      s,
      await swap(s, cusdt, cbtc, parseUnits("250", 6), { minOut: parseUnits("1", 8) })
    );
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.deepEqual(sell.logs, buy.logs);
    assert.deepEqual(refund.logs, buy.logs);
    assert.deepEqual(sell.transfers, buy.transfers);
    assert.deepEqual(refund.transfers, buy.transfers);
    assert.deepEqual(sell.swapped, buy.swapped);
    assert.deepEqual(refund.swapped, buy.swapped);
    assert.equal(buy.transfers.length, 4);
    assert.equal(buy.logs.filter((log) => log.emitter === "pool").length, 1);
    const gases = [buy.gas, sell.gas, refund.gas].sort((x, y) => (x < y ? -1 : 1));
    assert.ok(gases[2] - gases[0] <= 1_000n, `gas ranged from ${gases[0]} to ${gases[2]}`);
  });
});

void describe("TintSwapPool fresh prices", async () => {
  const s = await setup();
  const { env, pool, prices, cusdt, cbtc, usdt, btc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  await give(env, btc, cbtc, pool.address, parseUnits("1", 8));
  await give(env, usdt, cusdt, pool.address, parseUnits("100000", 6));
  await give(env, usdt, cusdt, alice.address, parseUnits("5000", 6));
  for (const token of [cusdt, cbtc])
    await token.write.setOperator([pool.address, Number(FAR_FUTURE)], { account: alice });

  void it("starts with a 15 second limit on how old a swap price may be", async () => {
    assert.equal(await pool.read.swapMaxAge(), 15n);
    assert.equal(await pool.read.DEFAULT_SWAP_MAX_AGE(), 15n);
  });

  void it("refuses a swap on a stored price older than the limit, even one the price book still accepts", async () => {
    await refreshBitcoin(s, "50000");
    const [price, , stored] = await prices.read.quoteOf([cbtc.address]);
    assert.equal(price, PRICE("50000"));
    await env.networkHelpers.time.increase(50);
    assert.equal((await prices.read.priceOf([cbtc.address]))[0], PRICE("50000"));
    const { args } = await request(s, cusdt, cbtc, parseUnits("1000", 6), { updates: [] });
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap(args, { account: alice }),
      pool,
      "StalePrice",
      [cbtc.address, stored]
    );
  });

  void it("accepts the same swap when a fresh price comes with it", async () => {
    const btcBefore = await balance(s, cbtc, alice.address);
    const update = pythUpdate(BTC, PRICE("50000"), -8, await freshTime(env));
    const fee = await prices.read.pythUpdateFee([[update]]);
    await swap(s, cusdt, cbtc, parseUnits("1000", 6), { updates: [update], value: fee });
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 19_940n);
  });

  void it("accepts a price exactly at the limit and refuses one a second older", async () => {
    await refreshBitcoin(s);
    const [, , stored] = await prices.read.quoteOf([cbtc.address]);
    await env.networkHelpers.time.setNextBlockTimestamp(stored + 15n);
    await swap(s, cusdt, cbtc, 1_000n, { updates: [] });
    await env.networkHelpers.time.setNextBlockTimestamp(stored + 16n);
    const { args } = await request(s, cusdt, cbtc, 1_000n, { updates: [] });
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap(args, { account: alice }),
      pool,
      "StalePrice",
      [cbtc.address, stored]
    );
  });

  void it("sells at the price minus its confidence and buys at the price plus its confidence", async () => {
    const conf = PRICE("50");
    const bid = PRICE("50000") - conf;
    const ask = PRICE("50000") + conf;
    const usdtPrice = PRICE("1");
    const btcBefore = await balance(s, cbtc, alice.address);
    const usdtBefore = await balance(s, cusdt, alice.address);
    const spent = parseUnits("1000", 6);
    await refreshBitcoin(s, "50000", conf);
    await s.pool.write.swap((await request(s, cusdt, cbtc, spent, { updates: [] })).args, {
      account: alice,
    });
    const bought = (spent * usdtPrice * 9_970n) / (ask * 10_000n);
    assert.equal(bought, 19_920n);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + bought);
    await refreshBitcoin(s, "50000", conf);
    await s.pool.write.swap((await request(s, cbtc, cusdt, 100n, { updates: [] })).args, {
      account: alice,
    });
    const sold = (100n * bid * 9_970n) / (usdtPrice * 10_000n);
    assert.equal(sold, 4_980_015n);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore - spent + sold);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + bought - 100n);
  });

  void it("looks the same on chain whichever way a swap with a confidence band goes", async () => {
    const client = await env.viem.getPublicClient();
    const trace = async (hash: `0x${string}`) => {
      const receipt = await client.waitForTransactionReceipt({ hash });
      return receipt.logs.map((log) => [log.address.toLowerCase(), log.topics[0]].join(":"));
    };
    await refreshBitcoin(s, "50000", PRICE("50"));
    const buyRequest = await request(s, cusdt, cbtc, parseUnits("10", 6), { updates: [] });
    const buy = await pool.write.swap(buyRequest.args, { account: alice });
    const sellRequest = await request(s, cbtc, cusdt, 100n, { updates: [] });
    const sell = await pool.write.swap(sellRequest.args, { account: alice });
    const buyTrace = await trace(buy);
    assert.ok(buyTrace.length > 0);
    assert.deepEqual(buyTrace, await trace(sell));
    assert.deepEqual(
      await transfersTo(s, buy, alice.address),
      await transfersTo(s, sell, alice.address)
    );
    const [buyTx, sellTx] = await Promise.all(
      [buy, sell].map((hash) => client.getTransaction({ hash }))
    );
    assert.equal(buyTx.input.length, sellTx.input.length);
    const handle = await cbtc.read.confidentialBalanceOf([alice.address]);
    await assert.rejects(decrypt(env, handle, cbtc.address, bob.address));
  });

  void it("lets only the owner change the limit, within 5 to 60 seconds", async () => {
    for (const wrong of [0n, 4n, 61n]) {
      await assertions.revertWithCustomErrorWithArgs(
        pool.write.setSwapMaxAge([wrong]),
        pool,
        "InvalidSwapMaxAge",
        [wrong]
      );
    }
    await assertions.revertWithCustomError(
      pool.write.setSwapMaxAge([10n], { account: alice }),
      pool,
      "OwnableUnauthorizedAccount"
    );
    for (const right of [5n, 60n, 15n]) {
      await assertions.emitWithArgs(pool.write.setSwapMaxAge([right]), pool, "SwapMaxAgeSet", [
        right,
      ]);
      assert.equal(await pool.read.swapMaxAge(), right);
    }
  });

  void it("sets the limit once while upgrading, and only the owner can", async () => {
    const next = await env.viem.deployContract("TintSwapPool");
    const setTo = (seconds: bigint) =>
      encodeFunctionData({ abi: pool.abi, functionName: "initializeSwapMaxAge", args: [seconds] });
    await assertions.revertWithCustomError(
      pool.write.upgradeToAndCall([next.address, setTo(20n)], { account: alice }),
      pool,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.upgradeToAndCall([next.address, setTo(61n)]),
      pool,
      "InvalidSwapMaxAge",
      [61n]
    );
    await assertions.emitWithArgs(
      pool.write.upgradeToAndCall([next.address, setTo(20n)]),
      pool,
      "SwapMaxAgeSet",
      [20n]
    );
    assert.equal(await pool.read.swapMaxAge(), 20n);
    assert.equal(await pool.read.feeBps(), 30);
    assert.equal((await pool.read.listedTokens()).length, 3);
    await assertions.revertWithCustomError(
      pool.write.initializeSwapMaxAge([30n]),
      pool,
      "InvalidInitialization"
    );
    await assertions.revertWithCustomError(
      next.write.initializeSwapMaxAge([30n]),
      next,
      "InvalidInitialization"
    );
  });
});
