import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeFunctionData, type Hex, parseEventLogs, parseUnits } from "viem";
import { decrypt, PRICE } from "../fixtures.js";
import { now, ZERO } from "../helpers.js";
import {
  type Account,
  balance,
  bitcoinUpdate,
  createOrder,
  DAY,
  decryptFlag,
  give,
  type Jobs,
  type OrderTerms,
  type Side,
  setBitcoin,
  setupJobs,
  sorted,
  traceOf,
} from "../jobs.js";

const MAX_HCU_PER_TX = 20_000_000;
const MAX_HCU_DEPTH_PER_TX = 5_000_000;
const UNIT = 10n ** 12n;

function bitcoinLimit(s: Jobs, usd: bigint) {
  const btcFirst = sorted(s, s.cbtc, s.cusdt).sellsA;
  return btcFirst ? usd * UNIT : UNIT / usd;
}

async function place(
  s: Jobs,
  account: Account,
  side: Side,
  terms: Partial<OrderTerms> & { usd?: bigint } = {}
) {
  return createOrder(s, account, side, {
    expiresAt: terms.expiresAt ?? (await now(s.env)) + DAY,
    limitPrice: terms.limitPrice ?? bitcoinLimit(s, terms.usd ?? 55_000n),
  });
}

function sellBitcoin(s: Jobs, amount: bigint, extra: Partial<Side> = {}): Side {
  return { sell: s.cbtc, buy: s.cusdt, amount, ...extra };
}

function buyBitcoin(s: Jobs, amount: bigint, extra: Partial<Side> = {}): Side {
  return { sell: s.cusdt, buy: s.cbtc, amount, ...extra };
}

async function lastOrderId(s: Jobs) {
  const ids = await s.orders.read.openOrders();
  return ids[ids.length - 1];
}

async function hidden(s: Jobs, orderId: bigint, who: Hex) {
  const order = await s.orders.read.orderOf([orderId]);
  return {
    amount: await decrypt(s.env, order.amount, s.orders.address, who),
    limit: await decrypt(s.env, order.limitPrice, s.orders.address, who),
    filled: await decryptFlag(s, order.filled, s.orders.address, who),
    sellsA: await decryptFlag(s, order.sellsA, s.orders.address, who),
  };
}

async function tryAt(s: Jobs, orderId: bigint, usd: string, account: Account, conf = 0n) {
  await setBitcoin(s, usd, conf);
  return s.orders.write.tryFill([orderId, []], { account });
}

async function events(s: Jobs, hash: Hex) {
  const receipt = await (await s.env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
  return parseEventLogs({ abi: s.orders.abi, logs: receipt.logs });
}

void describe("TintLimitOrders", async () => {
  const s = await setupJobs();
  const { env, orders, cusdt, cbtc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  const pair = sorted(s, cbtc, cusdt);
  await give(s, s.btc, cbtc, alice.address, parseUnits("0.1", 8));
  await give(s, s.usdt, cusdt, alice.address, parseUnits("100000", 6));

  void it("books the amount that arrived and keeps amount, side, limit and outcome readable only by the owner", async () => {
    const hash = await place(s, alice, sellBitcoin(s, 10_000n));
    const [placed] = (await events(s, hash)).filter((log) => log.eventName === "OrderPlaced");
    assert.deepEqual(
      Object.keys(placed.args).sort(),
      ["expiresAt", "orderId", "owner", "tokenA", "tokenB"].sort()
    );
    const orderId = await lastOrderId(s);
    const order = await orders.read.orderOf([orderId]);
    assert.equal(order.owner.toLowerCase(), alice.address.toLowerCase());
    assert.equal(order.tokenA.toLowerCase(), pair.tokenA.address.toLowerCase());
    assert.equal(order.tokenB.toLowerCase(), pair.tokenB.address.toLowerCase());
    assert.equal(order.open, true);
    assert.deepEqual(await hidden(s, orderId, alice.address), {
      amount: 10_000n,
      limit: bitcoinLimit(s, 55_000n),
      filled: false,
      sellsA: pair.sellsA,
    });
    for (const reader of [bob.address, env.owner.account.address]) {
      await assert.rejects(decrypt(env, order.amount, orders.address, reader));
      await assert.rejects(decrypt(env, order.limitPrice, orders.address, reader));
      await assert.rejects(decryptFlag(s, order.filled, orders.address, reader));
      await assert.rejects(decryptFlag(s, order.sellsA, orders.address, reader));
    }
  });

  void it("does nothing visible while the price is below a sell limit", async () => {
    const orderId = await lastOrderId(s);
    const usdtBefore = await balance(s, cusdt, alice.address);
    await assertions.emit(tryAt(s, orderId, "50000", bob), orders, "OrderTried");
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.equal((await hidden(s, orderId, alice.address)).amount, 10_000n);
    assert.equal((await hidden(s, orderId, alice.address)).filled, false);
  });

  void it("fills once when the price crosses the limit, pays both tokens and never fills again", async () => {
    const orderId = await lastOrderId(s);
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    const hash = await tryAt(s, orderId, "56000", bob);
    const [tried] = (await events(s, hash)).filter((log) => log.eventName === "OrderTried");
    const got = pair.sellsA ? tried.args.paidB : tried.args.paidA;
    const other = pair.sellsA ? tried.args.paidA : tried.args.paidB;
    assert.equal(await decrypt(env, got, cusdt.address, alice.address), 558_320_000n);
    assert.equal(await decrypt(env, other, cbtc.address, alice.address), 0n);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + 558_320_000n);
    assert.equal((await hidden(s, orderId, alice.address)).filled, true);
    assert.equal((await hidden(s, orderId, alice.address)).amount, 0n);
    await tryAt(s, orderId, "57000", bob);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + 558_320_000n);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    await orders.write.cancel([orderId], { account: alice });
  });

  void it("fills a buy when the price falls to the limit", async () => {
    await place(s, alice, buyBitcoin(s, parseUnits("1000", 6)), { usd: 45_000n });
    const orderId = await lastOrderId(s);
    assert.equal((await hidden(s, orderId, alice.address)).sellsA, !pair.sellsA);
    const btcBefore = await balance(s, cbtc, alice.address);
    await tryAt(s, orderId, "46000", bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    await tryAt(s, orderId, "44000", bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 22_659n);
    await orders.write.cancel([orderId], { account: alice });
  });

  void it("looks the same from outside whichever side it is on", async () => {
    const sell = [await place(s, alice, sellBitcoin(s, 1_000n), { usd: 40_000n })];
    const sellId = await lastOrderId(s);
    const buy = [await place(s, alice, buyBitcoin(s, parseUnits("10", 6)), { usd: 60_000n })];
    const buyId = await lastOrderId(s);
    sell.push(await tryAt(s, sellId, "50000", bob));
    buy.push(await tryAt(s, buyId, "50000", bob));
    sell.push(await orders.write.cancel([sellId], { account: alice }));
    buy.push(await orders.write.cancel([buyId], { account: alice }));
    for (let i = 0; i < sell.length; i++) {
      const sellTrace = await traceOf(s, sell[i]);
      assert.ok(sellTrace.length > 0);
      assert.deepEqual(sellTrace, await traceOf(s, buy[i]));
    }
  });

  void it("returns a non-zero amount sent on the unused side in the same call", async () => {
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    await place(s, alice, sellBitcoin(s, 700n, { wrongSide: parseUnits("50", 6) }));
    const orderId = await lastOrderId(s);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore - 700n);
    assert.equal((await hidden(s, orderId, alice.address)).amount, 700n);
    await orders.write.cancel([orderId], { account: alice });
  });

  void it("keeps the order open when the pool cannot cover it", async () => {
    await place(s, alice, buyBitcoin(s, parseUnits("90000", 6)), { usd: 60_000n });
    const orderId = await lastOrderId(s);
    const btcBefore = await balance(s, cbtc, alice.address);
    await tryAt(s, orderId, "50000", bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    assert.equal((await hidden(s, orderId, alice.address)).amount, parseUnits("90000", 6));
    assert.equal((await hidden(s, orderId, alice.address)).filled, false);
  });

  void it("lets only the owner cancel before expiry, returns the rest in both tokens, and stops after expiry", async () => {
    const orderId = await lastOrderId(s);
    await assertions.revertWithCustomErrorWithArgs(
      orders.write.cancel([orderId], { account: bob }),
      orders,
      "NotOrderOwner",
      [orderId, bob.address]
    );
    const usdtBefore = await balance(s, cusdt, alice.address);
    const hash = await orders.write.cancel([orderId], { account: alice });
    const [event] = (await events(s, hash)).filter((log) => log.eventName === "OrderCancelled");
    assert.equal(event.args.orderId, orderId);
    const returned = pair.sellsA ? event.args.returnedB : event.args.returnedA;
    const other = pair.sellsA ? event.args.returnedA : event.args.returnedB;
    assert.equal(
      await decrypt(env, returned, cusdt.address, alice.address),
      parseUnits("90000", 6)
    );
    assert.equal(await decrypt(env, other, cbtc.address, alice.address), 0n);
    await assert.rejects(decrypt(env, returned, cusdt.address, bob.address));
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + parseUnits("90000", 6));
    await assertions.revertWithCustomErrorWithArgs(
      orders.write.cancel([orderId], { account: alice }),
      orders,
      "OrderNotOpen",
      [orderId]
    );
    await assertions.revertWithCustomErrorWithArgs(
      orders.write.tryFill([orderId, []], { account: bob }),
      orders,
      "OrderNotOpen",
      [orderId]
    );
    const expiresAt = (await now(env)) + 3600n;
    await place(s, alice, sellBitcoin(s, 100n), { expiresAt });
    const late = await lastOrderId(s);
    await env.networkHelpers.time.increase(3601);
    await assertions.revertWithCustomErrorWithArgs(
      tryAt(s, late, "60000", bob),
      orders,
      "OrderExpired",
      [late, expiresAt]
    );
    const btcBefore = await balance(s, cbtc, alice.address);
    await orders.write.cancel([late], { account: bob });
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 100n);
    assert.equal(await orders.read.openCountOf([alice.address]), 0n);
  });

  void it("refreshes prices in the attempt, charges the price fee, refunds the rest and stays within limits", async () => {
    const created = await place(s, alice, sellBitcoin(s, 100n));
    const orderId = await lastOrderId(s);
    const update = await bitcoinUpdate(s, "56000");
    const fee = await s.prices.read.pythUpdateFee([[update]]);
    await assertions.revertWithCustomErrorWithArgs(
      orders.write.tryFill([orderId, [update]], { account: bob, value: fee - 1n }),
      orders,
      "UpdateFeeTooLow",
      [fee - 1n, fee]
    );
    const client = await env.viem.getPublicClient();
    const before = await client.getBalance({ address: bob.address });
    const hash = await orders.write.tryFill([orderId, [update]], {
      account: bob,
      value: fee + 700n,
    });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const after = await client.getBalance({ address: bob.address });
    assert.equal(before - after - receipt.gasUsed * receipt.effectiveGasPrice, fee);
    assert.equal((await hidden(s, orderId, alice.address)).filled, true);
    for (const [name, tx] of [
      ["create", created],
      ["tryFill", hash],
    ] as const) {
      const { globalHCU, maxHCUDepth } = await env.fhevm.computeTransactionHCU(tx);
      assert.ok(globalHCU <= MAX_HCU_PER_TX, `${name} used ${globalHCU} HCU`);
      assert.ok(maxHCUDepth <= MAX_HCU_DEPTH_PER_TX, `${name} reached depth ${maxHCUDepth}`);
    }
    const caller = await env.viem.deployContract("RejectingCaller");
    await setBitcoin(s);
    const data = encodeFunctionData({
      abi: orders.abi,
      functionName: "tryFill",
      args: [orderId, []],
    });
    await assertions.revertWithCustomError(
      caller.write.forward([orders.address, data], { value: 1n }),
      caller,
      "CallFailed"
    );
    await caller.write.forward([orders.address, data]);
  });

  void it("refuses bad expiries, unlisted tokens, pairs out of order, another account's inputs and a fourth order", async () => {
    const t = await now(env);
    await assertions.revertWithCustomError(
      place(s, alice, sellBitcoin(s, 1n), { expiresAt: t }),
      orders,
      "ExpiryOutOfRange"
    );
    await assertions.revertWithCustomError(
      place(s, alice, sellBitcoin(s, 1n), { expiresAt: t + 8n * DAY }),
      orders,
      "ExpiryOutOfRange"
    );
    await assertions.revertWithCustomErrorWithArgs(
      place(s, alice, { sell: cbtc, buy: s.ceur, amount: 1n }),
      orders,
      "TokenNotListed",
      [s.ceur.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      place(
        s,
        alice,
        sellBitcoin(s, 1n, {
          tokens: { tokenA: pair.tokenB.address, tokenB: pair.tokenA.address },
        })
      ),
      orders,
      "UnorderedPair",
      [pair.tokenB.address, pair.tokenA.address]
    );
    await assert.rejects(place(s, alice, sellBitcoin(s, 1n, { encryptedBy: bob })));
    await place(s, alice, sellBitcoin(s, 1n));
    await place(s, alice, sellBitcoin(s, 1n));
    assert.equal(await orders.read.openCountOf([alice.address]), 3n);
    await assertions.revertWithCustomErrorWithArgs(
      place(s, alice, sellBitcoin(s, 1n)),
      orders,
      "TooManyActive",
      [alice.address, 3n]
    );
  });
});

void describe("TintLimitOrders cautious prices", async () => {
  const s = await setupJobs();
  const { env, orders, cusdt, cbtc } = s;
  const alice = env.alice.account;
  const bob = env.bob.account;
  const band = PRICE("50");
  await give(s, s.btc, cbtc, alice.address, parseUnits("0.1", 8));
  await give(s, s.usdt, cusdt, alice.address, parseUnits("10000", 6));

  void it("never sells below the limit minus the fee, even when the middle price is above it", async () => {
    await place(s, alice, sellBitcoin(s, 10_000n), { usd: 50_000n });
    const orderId = await lastOrderId(s);
    const usdtBefore = await balance(s, cusdt, alice.address);
    await tryAt(s, orderId, "50000", bob, band);
    await tryAt(s, orderId, "50040", bob, band);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.equal((await hidden(s, orderId, alice.address)).filled, false);
    await tryAt(s, orderId, "50100", bob, band);
    const got = (await balance(s, cusdt, alice.address)) - usdtBefore;
    assert.equal(got, (10_000n * (PRICE("50100") - band) * 9_970n) / (PRICE("1") * 10_000n));
    assert.ok(got >= (10_000n * 50_000n * 9_970n) / 10_000n);
    assert.equal((await hidden(s, orderId, alice.address)).filled, true);
    await orders.write.cancel([orderId], { account: alice });
  });

  void it("never buys above the limit plus the fee, even when the middle price is below it", async () => {
    const spend = parseUnits("1000", 6);
    await place(s, alice, buyBitcoin(s, spend), { usd: 50_000n });
    const orderId = await lastOrderId(s);
    const btcBefore = await balance(s, cbtc, alice.address);
    await tryAt(s, orderId, "50000", bob, band);
    await tryAt(s, orderId, "49960", bob, band);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    await tryAt(s, orderId, "49900", bob, band);
    const got = (await balance(s, cbtc, alice.address)) - btcBefore;
    assert.equal(got, (spend * PRICE("1") * 9_970n) / ((PRICE("49900") + band) * 10_000n));
    assert.ok(got >= (spend * 9_970n) / (50_000n * 10_000n));
    assert.equal((await hidden(s, orderId, alice.address)).filled, true);
    await orders.write.cancel([orderId], { account: alice });
  });

  void it("reports the middle price and refuses to judge the limit on a price older than the pool accepts", async () => {
    await place(s, alice, sellBitcoin(s, 1_000n), { usd: 70_000n });
    const orderId = await lastOrderId(s);
    const hash = await tryAt(s, orderId, "50000", bob, band);
    const [tried] = (await events(s, hash)).filter((log) => log.eventName === "OrderTried");
    const btcFirst = sorted(s, cbtc, cusdt).sellsA;
    assert.equal(tried.args.price, btcFirst ? 50_000n * UNIT : UNIT / 50_000n);
    await setBitcoin(s, "50000", band);
    const [, , stored] = await s.prices.read.quoteOf([cbtc.address]);
    await env.networkHelpers.time.increase(30);
    await env.viem.assertions.revertWithCustomErrorWithArgs(
      orders.write.tryFill([orderId, []], { account: bob }),
      orders,
      "StalePrice",
      [cbtc.address, stored]
    );
    await orders.write.tryFill([orderId, [await bitcoinUpdate(s, "50000", band)]], {
      account: bob,
      value: 3n,
    });
    assert.equal((await hidden(s, orderId, alice.address)).amount, 1_000n);
    await orders.write.cancel([orderId], { account: alice });
  });
});

void describe("TintLimitOrders limits and administration", async () => {
  const s = await setupJobs();
  const { env, orders, cbtc } = s;
  const { assertions } = env.viem;
  const wallets = await env.viem.getWalletClients();
  const alice = env.alice.account;

  void it("caps open orders in total", async () => {
    const accounts = wallets.slice(1, 11).map((wallet) => wallet.account);
    for (const account of accounts) {
      await give(s, s.btc, cbtc, account.address, parseUnits("0.001", 8));
      for (let i = 0; i < 3; i++) await place(s, account, sellBitcoin(s, 1n));
    }
    assert.equal((await orders.read.openOrders()).length, 30);
    const extra = wallets[11].account;
    await give(s, s.btc, cbtc, extra.address, parseUnits("0.001", 8));
    await assertions.revertWithCustomErrorWithArgs(
      place(s, extra, sellBitcoin(s, 1n)),
      orders,
      "TooManyInTotal",
      [30n]
    );
  });

  void it("pauses new orders and attempts but never cancels", async () => {
    const asAlice = { account: alice };
    await assertions.revertWithCustomError(
      orders.write.pause(asAlice),
      orders,
      "OwnableUnauthorizedAccount"
    );
    await orders.write.pause();
    await assertions.revertWithCustomError(
      place(s, alice, sellBitcoin(s, 1n)),
      orders,
      "EnforcedPause"
    );
    const [orderId] = await orders.read.openOrders();
    await assertions.revertWithCustomError(
      orders.write.tryFill([orderId, []]),
      orders,
      "EnforcedPause"
    );
    await orders.write.cancel([orderId], asAlice);
    await assertions.revertWithCustomError(
      orders.write.unpause(asAlice),
      orders,
      "OwnableUnauthorizedAccount"
    );
    await orders.write.unpause();
    assert.equal(await orders.read.paused(), false);
  });

  void it("starts with a pool, upgrades only by the owner and reports its version", async () => {
    assert.equal((await orders.read.pool()).toLowerCase(), s.pool.address.toLowerCase());
    assert.equal(await orders.read.version(), "2.1.0");
    await assert.rejects(
      env.api.deployProxy("TintLimitOrders", [env.owner.account.address, ZERO], { kind: "uups" })
    );
    const next = await env.viem.deployContract("TintLimitOrders");
    await assertions.revertWithCustomError(
      orders.write.upgradeToAndCall([next.address, "0x"], { account: alice }),
      orders,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      orders.write.upgradeToAndCall([ZERO, "0x"]),
      orders,
      "ZeroAddress"
    );
    await orders.write.upgradeToAndCall([next.address, "0x"]);
    assert.equal((await orders.read.openOrders()).length, 29);
  });
});

void describe("TintLimitOrders clean-up", async () => {
  const s = await setupJobs();
  const { env, orders, cbtc, cusdt } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  const pair = sorted(s, cbtc, cusdt);
  await give(s, s.btc, cbtc, alice.address, parseUnits("0.1", 8));

  void it("lets the contract owner cancel any order and always returns the rest to the order owner", async () => {
    await place(s, alice, sellBitcoin(s, 5_000n));
    const orderId = await lastOrderId(s);
    await assertions.revertWithCustomErrorWithArgs(
      orders.write.cancel([orderId], { account: bob }),
      orders,
      "NotOrderOwner",
      [orderId, bob.address]
    );
    const before = await balance(s, cbtc, alice.address);
    const hash = await orders.write.cancel([orderId]);
    const [event] = (await events(s, hash)).filter((log) => log.eventName === "OrderCancelled");
    assert.equal(event.args.caller.toLowerCase(), env.owner.account.address.toLowerCase());
    const returned = pair.sellsA ? event.args.returnedA : event.args.returnedB;
    assert.equal(await decrypt(env, returned, cbtc.address, alice.address), 5_000n);
    await assert.rejects(decrypt(env, returned, cbtc.address, env.owner.account.address));
    assert.equal(await balance(s, cbtc, alice.address), before + 5_000n);
    assert.equal(await orders.read.openCountOf([alice.address]), 0n);
  });
});
