import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeFunctionData, parseEventLogs, parseUnits } from "viem";
import { PRICE, decrypt } from "../fixtures.js";
import { now, ZERO } from "../helpers.js";
import {
  type Account,
  balance,
  bitcoinUpdate,
  DAY,
  fund,
  give,
  type Jobs,
  type OrderTerms,
  orderData,
  setBitcoin,
  setupJobs,
  type Wrapper,
} from "../jobs.js";

const SELL = 0;
const BUY = 1;
const MAX_HCU_PER_TX = 20_000_000;
const MAX_HCU_DEPTH_PER_TX = 5_000_000;

async function place(
  s: Jobs,
  account: Account,
  from: Wrapper,
  amount: bigint,
  terms: Partial<OrderTerms> = {}
) {
  const data = await orderData(s, account, {
    tokenOut: terms.tokenOut ?? s.cusdt.address,
    side: terms.side ?? SELL,
    expiresAt: terms.expiresAt ?? (await now(s.env)) + DAY,
    limitPrice: terms.limitPrice ?? PRICE("55000"),
  });
  return fund(s, from, account, s.orders.address, amount, data);
}

async function lastOrderId(s: Jobs) {
  const ids = await s.orders.read.openOrders();
  return ids[ids.length - 1];
}

async function hidden(s: Jobs, orderId: bigint, who: `0x${string}`) {
  const order = await s.orders.read.orderOf([orderId]);
  return {
    amount: await decrypt(s.env, order.amount, s.orders.address, who),
    limit: await decrypt(s.env, order.limitPrice, s.orders.address, who),
    filled: await s.env.fhevm.helpers.decryptBool({
      ebool: order.filled,
      contractAddress: s.orders.address,
      userAddress: who,
    }),
  };
}

async function tryAt(s: Jobs, orderId: bigint, usd: string, account: Account) {
  await setBitcoin(s, usd);
  return s.orders.write.tryFill([orderId, []], { account });
}

void describe("TintLimitOrders", async () => {
  const s = await setupJobs();
  const { env, orders, cusdt, cbtc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  await give(s, s.btc, cbtc, alice.address, parseUnits("0.1", 8));
  await give(s, s.usdt, cusdt, alice.address, parseUnits("100000", 6));

  void it("books the amount that arrived and keeps amount, limit and outcome readable only by the owner", async () => {
    await assertions.emit(place(s, alice, cbtc, 10_000n), orders, "OrderPlaced");
    const orderId = await lastOrderId(s);
    const order = await orders.read.orderOf([orderId]);
    assert.equal(order.owner.toLowerCase(), alice.address.toLowerCase());
    assert.equal(order.side, SELL);
    assert.equal(order.open, true);
    assert.deepEqual(await hidden(s, orderId, alice.address), {
      amount: 10_000n,
      limit: PRICE("55000"),
      filled: false,
    });
    for (const reader of [bob.address, env.owner.account.address]) {
      await assert.rejects(decrypt(env, order.amount, orders.address, reader));
      await assert.rejects(decrypt(env, order.limitPrice, orders.address, reader));
      await assert.rejects(
        env.fhevm.helpers.decryptBool({
          ebool: order.filled,
          contractAddress: orders.address,
          userAddress: reader,
        })
      );
    }
  });

  void it("does nothing visible while the price is below a sell limit", async () => {
    const orderId = await lastOrderId(s);
    const usdtBefore = await balance(s, cusdt, alice.address);
    await assertions.emit(tryAt(s, orderId, "50000", bob), orders, "OrderTried");
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.deepEqual(await hidden(s, orderId, alice.address), {
      amount: 10_000n,
      limit: PRICE("55000"),
      filled: false,
    });
  });

  void it("fills once when the price crosses the limit and never again", async () => {
    const orderId = await lastOrderId(s);
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    await tryAt(s, orderId, "56000", bob);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + 558_320_000n);
    assert.equal((await hidden(s, orderId, alice.address)).filled, true);
    assert.equal((await hidden(s, orderId, alice.address)).amount, 0n);
    await tryAt(s, orderId, "57000", bob);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + 558_320_000n);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    await orders.write.cancel([orderId], { account: alice });
  });

  void it("fills a buy when the price falls to the limit", async () => {
    await place(s, alice, cusdt, parseUnits("1000", 6), {
      tokenOut: cbtc.address,
      side: BUY,
      limitPrice: PRICE("45000"),
    });
    const orderId = await lastOrderId(s);
    const btcBefore = await balance(s, cbtc, alice.address);
    await tryAt(s, orderId, "46000", bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    await tryAt(s, orderId, "44000", bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 22_659n);
    await orders.write.cancel([orderId], { account: alice });
  });

  void it("keeps the order open when the pool cannot cover it", async () => {
    await place(s, alice, cusdt, parseUnits("90000", 6), {
      tokenOut: cbtc.address,
      side: BUY,
      limitPrice: PRICE("60000"),
    });
    const orderId = await lastOrderId(s);
    const btcBefore = await balance(s, cbtc, alice.address);
    await tryAt(s, orderId, "50000", bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    assert.deepEqual(await hidden(s, orderId, alice.address), {
      amount: parseUnits("90000", 6),
      limit: PRICE("60000"),
      filled: false,
    });
  });

  void it("lets only the owner cancel before expiry, returns the rest, and stops after expiry", async () => {
    const orderId = await lastOrderId(s);
    await assertions.revertWithCustomErrorWithArgs(
      orders.write.cancel([orderId], { account: bob }),
      orders,
      "NotOrderOwner",
      [orderId, bob.address]
    );
    const usdtBefore = await balance(s, cusdt, alice.address);
    const hash = await orders.write.cancel([orderId], { account: alice });
    const receipt = await (await env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
    const [event] = parseEventLogs({
      abi: orders.abi,
      logs: receipt.logs,
      eventName: "OrderCancelled",
    });
    assert.equal(event.args.orderId, orderId);
    assert.equal(
      await decrypt(env, event.args.returned, cusdt.address, alice.address),
      parseUnits("90000", 6)
    );
    await assert.rejects(decrypt(env, event.args.returned, cusdt.address, bob.address));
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
    await place(s, alice, cbtc, 100n, { expiresAt });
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

  void it("refreshes prices in the attempt, charges the price fee and refunds the rest", async () => {
    await place(s, alice, cbtc, 100n);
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
    const { globalHCU, maxHCUDepth } = await env.fhevm.computeTransactionHCU(hash);
    assert.ok(globalHCU <= MAX_HCU_PER_TX, `tryFill used ${globalHCU} HCU`);
    assert.ok(maxHCUDepth <= MAX_HCU_DEPTH_PER_TX, `tryFill reached depth ${maxHCUDepth}`);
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

  void it("refuses bad expiries, unlisted tokens, another account's limit and a fourth order", async () => {
    const t = await now(env);
    await assertions.revertWithCustomError(
      place(s, alice, cbtc, 1n, { expiresAt: t }),
      orders,
      "ExpiryOutOfRange"
    );
    await assertions.revertWithCustomError(
      place(s, alice, cbtc, 1n, { expiresAt: t + 8n * DAY }),
      orders,
      "ExpiryOutOfRange"
    );
    await assertions.revertWithCustomErrorWithArgs(
      place(s, alice, cbtc, 1n, { tokenOut: s.ceur.address }),
      orders,
      "TokenNotListed",
      [s.ceur.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      place(s, alice, cbtc, 1n, { tokenOut: cbtc.address }),
      orders,
      "SameToken",
      [cbtc.address]
    );
    const data = await orderData(s, bob, {
      tokenOut: cusdt.address,
      side: SELL,
      expiresAt: t + DAY,
      limitPrice: 1n,
    });
    await assert.rejects(fund(s, cbtc, alice, orders.address, 1n, data));
    await place(s, alice, cbtc, 1n);
    await place(s, alice, cbtc, 1n);
    assert.equal(await orders.read.openCountOf([alice.address]), 3n);
    await assertions.revertWithCustomErrorWithArgs(
      place(s, alice, cbtc, 1n),
      orders,
      "TooManyActive",
      [alice.address, 3n]
    );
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
      for (let i = 0; i < 3; i++) await place(s, account, cbtc, 1n);
    }
    assert.equal((await orders.read.openOrders()).length, 30);
    const extra = wallets[11].account;
    await give(s, s.btc, cbtc, extra.address, parseUnits("0.001", 8));
    await assertions.revertWithCustomErrorWithArgs(
      place(s, extra, cbtc, 1n),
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
    await assertions.revertWithCustomError(place(s, alice, cbtc, 1n), orders, "EnforcedPause");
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
    assert.equal(await orders.read.version(), "1.1.0");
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
  const { env, orders, cbtc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  await give(s, s.btc, cbtc, alice.address, parseUnits("0.1", 8));

  void it("lets the contract owner cancel any order and always returns the rest to the order owner", async () => {
    await place(s, alice, cbtc, 5_000n);
    const orderId = await lastOrderId(s);
    await assertions.revertWithCustomErrorWithArgs(
      orders.write.cancel([orderId], { account: bob }),
      orders,
      "NotOrderOwner",
      [orderId, bob.address]
    );
    const before = await balance(s, cbtc, alice.address);
    const hash = await orders.write.cancel([orderId]);
    const receipt = await (await env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
    const [event] = parseEventLogs({
      abi: orders.abi,
      logs: receipt.logs,
      eventName: "OrderCancelled",
    });
    assert.equal(event.args.caller.toLowerCase(), env.owner.account.address.toLowerCase());
    assert.equal(await decrypt(env, event.args.returned, cbtc.address, alice.address), 5_000n);
    await assert.rejects(
      decrypt(env, event.args.returned, cbtc.address, env.owner.account.address)
    );
    assert.equal(await balance(s, cbtc, alice.address), before + 5_000n);
    assert.equal(await orders.read.openCountOf([alice.address]), 0n);
  });
});
