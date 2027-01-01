import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeFunctionData, type Hex, parseEventLogs, parseUnits } from "viem";
import { decrypt } from "../fixtures.js";
import { now, ZERO } from "../helpers.js";
import {
  type Account,
  balance,
  bitcoinUpdate,
  createPlan,
  DAY,
  decryptFlag,
  give,
  HOUR,
  type Jobs,
  type PlanTerms,
  type Side,
  setBitcoin,
  setupJobs,
  sorted,
  traceOf,
} from "../jobs.js";

const MAX_HCU_PER_TX = 20_000_000;
const MAX_HCU_DEPTH_PER_TX = 5_000_000;

async function startPlan(
  s: Jobs,
  account: Account,
  budget: bigint,
  terms: Partial<PlanTerms> = {},
  side: Partial<Side> = {}
) {
  return createPlan(
    s,
    account,
    { sell: s.cusdt, buy: s.cbtc, amount: budget, ...side },
    {
      interval: terms.interval ?? DAY,
      endsAt: terms.endsAt ?? (await now(s.env)) + 30n * DAY,
      amountPerRun: terms.amountPerRun ?? parseUnits("100", 6),
    }
  );
}

async function lastPlanId(s: Jobs) {
  const ids = await s.plans.read.activePlans();
  return ids[ids.length - 1];
}

async function hidden(s: Jobs, planId: bigint, who: Hex) {
  const plan = await s.plans.read.planOf([planId]);
  return {
    perRun: await decrypt(s.env, plan.amountPerRun, s.plans.address, who),
    left: await decrypt(s.env, plan.budgetLeft, s.plans.address, who),
    sellsA: await decryptFlag(s, plan.sellsA, s.plans.address, who),
  };
}

async function runPlan(s: Jobs, planId: bigint, account: Account) {
  await setBitcoin(s);
  return s.plans.write.run([planId, []], { account });
}

async function events(s: Jobs, hash: Hex) {
  const receipt = await (await s.env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
  return parseEventLogs({ abi: s.plans.abi, logs: receipt.logs });
}

void describe("TintPlans", async () => {
  const s = await setupJobs();
  const { env, plans, cusdt, cbtc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  const pair = sorted(s, cusdt, cbtc);
  await give(s, s.usdt, cusdt, alice.address, parseUnits("100000", 6));
  await give(s, s.btc, cbtc, alice.address, parseUnits("0.1", 8));

  void it("stores the pair in fixed order with a hidden direction readable only by the owner", async () => {
    const start = await now(env);
    const hash = await startPlan(s, alice, parseUnits("250", 6), { endsAt: start + 30n * DAY });
    const planId = await lastPlanId(s);
    const [created] = (await events(s, hash)).filter((log) => log.eventName === "PlanCreated");
    assert.deepEqual(
      Object.keys(created.args).sort(),
      ["endsAt", "interval", "owner", "planId", "tokenA", "tokenB"].sort()
    );
    const plan = await plans.read.planOf([planId]);
    assert.equal(plan.owner.toLowerCase(), alice.address.toLowerCase());
    assert.equal(plan.tokenA.toLowerCase(), pair.tokenA.address.toLowerCase());
    assert.equal(plan.tokenB.toLowerCase(), pair.tokenB.address.toLowerCase());
    assert.ok(plan.tokenA.toLowerCase() < plan.tokenB.toLowerCase());
    assert.equal(plan.interval, DAY);
    assert.equal(plan.active, true);
    assert.deepEqual(await hidden(s, planId, alice.address), {
      perRun: parseUnits("100", 6),
      left: parseUnits("250", 6),
      sellsA: pair.sellsA,
    });
    assert.equal(await plans.read.activeCountOf([alice.address]), 1n);
    assert.equal(await balance(s, cusdt, alice.address), parseUnits("99750", 6));
    assert.equal(await balance(s, cbtc, alice.address), parseUnits("0.1", 6));
    for (const reader of [bob.address, env.owner.account.address]) {
      await assert.rejects(decrypt(env, plan.amountPerRun, plans.address, reader));
      await assert.rejects(decrypt(env, plan.budgetLeft, plans.address, reader));
      await assert.rejects(decryptFlag(s, plan.sellsA, plans.address, reader));
    }
  });

  void it("runs when due for anyone, pays both tokens to the owner and never spends past the budget", async () => {
    const planId = await lastPlanId(s);
    const usdtBefore = await balance(s, cusdt, alice.address);
    const hash = await runPlan(s, planId, bob);
    const [ran] = (await events(s, hash)).filter((log) => log.eventName === "PlanRan");
    const paid = ran.args;
    const bought = pair.sellsA ? paid.paidB : paid.paidA;
    const other = pair.sellsA ? paid.paidA : paid.paidB;
    assert.equal(await decrypt(env, bought, cbtc.address, alice.address), 1994n);
    assert.equal(await decrypt(env, other, cusdt.address, alice.address), 0n);
    await assert.rejects(decrypt(env, bought, cbtc.address, bob.address));
    assert.equal(await balance(s, cbtc, alice.address), parseUnits("0.1", 6) + 1994n);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore);
    assert.equal((await hidden(s, planId, alice.address)).left, parseUnits("150", 6));
    const plan = await plans.read.planOf([planId]);
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.run([planId, []], { account: bob }),
      plans,
      "RunNotDue",
      [planId, plan.nextRunAt]
    );
    for (let i = 0; i < 3; i++) {
      await env.networkHelpers.time.increase(Number(DAY));
      await runPlan(s, planId, bob);
    }
    assert.equal(await balance(s, cbtc, alice.address), parseUnits("0.1", 6) + 1994n * 2n + 997n);
    assert.equal((await hidden(s, planId, alice.address)).left, 0n);
    await plans.write.cancel([planId], { account: alice });
  });

  void it("runs the other way round with the same two tokens", async () => {
    await startPlan(
      s,
      alice,
      4_000n,
      { amountPerRun: 2_000n },
      { sell: cbtc, buy: cusdt, amount: 4_000n }
    );
    const planId = await lastPlanId(s);
    assert.equal((await hidden(s, planId, alice.address)).sellsA, !pair.sellsA);
    const usdtBefore = await balance(s, cusdt, alice.address);
    const btcBefore = await balance(s, cbtc, alice.address);
    await runPlan(s, planId, bob);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + 99_700_000n);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    assert.equal((await hidden(s, planId, alice.address)).left, 2_000n);
    await plans.write.cancel([planId], { account: alice });
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 2_000n);
  });

  void it("looks the same from outside whichever way it trades", async () => {
    const buyTraces = [await startPlan(s, alice, parseUnits("10", 6))];
    const buyId = await lastPlanId(s);
    const sellTraces = [
      await startPlan(
        s,
        alice,
        400n,
        { amountPerRun: 200n },
        { sell: cbtc, buy: cusdt, amount: 400n }
      ),
    ];
    const sellId = await lastPlanId(s);
    buyTraces.push(await runPlan(s, buyId, bob));
    sellTraces.push(await runPlan(s, sellId, bob));
    buyTraces.push(await plans.write.cancel([buyId], { account: alice }));
    sellTraces.push(await plans.write.cancel([sellId], { account: alice }));
    for (let i = 0; i < buyTraces.length; i++) {
      const buy = await traceOf(s, buyTraces[i]);
      const sell = await traceOf(s, sellTraces[i]);
      assert.deepEqual(buy, sell);
      assert.ok(buy.length > 0);
    }
    const created = await Promise.all(
      [buyTraces[0], sellTraces[0]].map(async (hash) => {
        const [log] = (await events(s, hash)).filter((item) => item.eventName === "PlanCreated");
        return log.eventName === "PlanCreated" ? [log.args.tokenA, log.args.tokenB] : [];
      })
    );
    assert.deepEqual(created[0], created[1]);
  });

  void it("returns a non-zero amount sent on the unused side in the same call", async () => {
    const btcBefore = await balance(s, cbtc, alice.address);
    const usdtBefore = await balance(s, cusdt, alice.address);
    await startPlan(s, alice, parseUnits("30", 6), {}, { wrongSide: 5_000n });
    const planId = await lastPlanId(s);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore - parseUnits("30", 6));
    assert.equal((await hidden(s, planId, alice.address)).left, parseUnits("30", 6));
    await plans.write.cancel([planId], { account: alice });
  });

  void it("returns the budget it could not swap", async () => {
    await startPlan(s, alice, parseUnits("60000", 6), { amountPerRun: parseUnits("60000", 6) });
    const planId = await lastPlanId(s);
    const btcBefore = await balance(s, cbtc, alice.address);
    await runPlan(s, planId, bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    assert.equal((await hidden(s, planId, alice.address)).left, parseUnits("60000", 6));
    await plans.write.cancel([planId], { account: alice });
  });

  void it("runs only on a price no older than the swap limit, and a price pushed in the run is fresh enough", async () => {
    await startPlan(s, alice, parseUnits("100", 6));
    const planId = await lastPlanId(s);
    await setBitcoin(s);
    const [, , stored] = await s.prices.read.quoteOf([cbtc.address]);
    await env.networkHelpers.time.increase(30);
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.run([planId, []], { account: bob }),
      s.pool,
      "StalePrice",
      [cbtc.address, stored]
    );
    const btcBefore = await balance(s, cbtc, alice.address);
    const update = await bitcoinUpdate(s);
    await plans.write.run([planId, [update]], {
      account: bob,
      value: await s.prices.read.pythUpdateFee([[update]]),
    });
    assert.equal(await balance(s, cbtc, alice.address), btcBefore + 1_994n);
    await plans.write.cancel([planId], { account: alice });
  });

  void it("refreshes prices in the run, charges the price fee, refunds the rest and stays within limits", async () => {
    const created = await startPlan(s, alice, parseUnits("10", 6), {
      amountPerRun: parseUnits("10", 6),
    });
    const planId = await lastPlanId(s);
    const update = await bitcoinUpdate(s);
    const fee = await s.prices.read.pythUpdateFee([[update]]);
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.run([planId, [update]], { account: bob, value: fee - 1n }),
      plans,
      "UpdateFeeTooLow",
      [fee - 1n, fee]
    );
    const client = await env.viem.getPublicClient();
    const before = await client.getBalance({ address: bob.address });
    const hash = await plans.write.run([planId, [update]], { account: bob, value: fee + 500n });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const after = await client.getBalance({ address: bob.address });
    assert.equal(before - after - receipt.gasUsed * receipt.effectiveGasPrice, fee);
    for (const [name, tx] of [
      ["create", created],
      ["run", hash],
    ] as const) {
      const { globalHCU, maxHCUDepth } = await env.fhevm.computeTransactionHCU(tx);
      assert.ok(globalHCU <= MAX_HCU_PER_TX, `${name} used ${globalHCU} HCU`);
      assert.ok(maxHCUDepth <= MAX_HCU_DEPTH_PER_TX, `${name} reached depth ${maxHCUDepth}`);
    }
  });

  void it("caps active plans per account", async () => {
    await startPlan(s, alice, 1n);
    await startPlan(s, alice, 1n);
    assert.equal(await plans.read.activeCountOf([alice.address]), 3n);
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(s, alice, 1n),
      plans,
      "TooManyActive",
      [alice.address, 3n]
    );
  });

  void it("lets only the owner cancel before the end, and returns the rest in both tokens", async () => {
    const planId = await lastPlanId(s);
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.cancel([planId], { account: bob }),
      plans,
      "NotPlanOwner",
      [planId, bob.address]
    );
    const usdtBefore = await balance(s, cusdt, alice.address);
    const left = (await hidden(s, planId, alice.address)).left;
    const hash = await plans.write.cancel([planId], { account: alice });
    const [event] = (await events(s, hash)).filter((log) => log.eventName === "PlanCancelled");
    assert.equal(event.args.planId, planId);
    assert.equal(event.args.caller.toLowerCase(), alice.address.toLowerCase());
    const returned = pair.sellsA ? event.args.returnedA : event.args.returnedB;
    const other = pair.sellsA ? event.args.returnedB : event.args.returnedA;
    assert.equal(await decrypt(env, returned, cusdt.address, alice.address), left);
    assert.equal(await decrypt(env, other, cbtc.address, alice.address), 0n);
    await assert.rejects(decrypt(env, returned, cusdt.address, bob.address));
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + left);
    assert.equal((await hidden(s, planId, alice.address)).left, 0n);
    assert.equal(await plans.read.activeCountOf([alice.address]), 2n);
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.cancel([planId], { account: alice }),
      plans,
      "PlanNotActive",
      [planId]
    );
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.run([planId, []], { account: bob }),
      plans,
      "PlanNotActive",
      [planId]
    );
  });

  void it("stops running after the end and lets anyone return the rest then", async () => {
    for (const id of await plans.read.activePlans()) {
      await plans.write.cancel([id], { account: alice });
    }
    const endsAt = (await now(env)) + 2n * HOUR;
    await startPlan(s, alice, parseUnits("5", 6), { endsAt, interval: HOUR });
    const planId = await lastPlanId(s);
    await env.networkHelpers.time.increase(Number(3n * HOUR));
    await assertions.revertWithCustomErrorWithArgs(runPlan(s, planId, bob), plans, "PlanEnded", [
      planId,
      endsAt,
    ]);
    const usdtBefore = await balance(s, cusdt, alice.address);
    await plans.write.cancel([planId], { account: bob });
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + parseUnits("5", 6));
  });

  void it("refuses bad terms, pairs out of order and tokens the pool does not list", async () => {
    const t = await now(env);
    await give(s, s.eur, s.ceur, alice.address, 10n);
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(s, alice, 1n, {}, { sell: s.ceur, buy: cbtc }),
      plans,
      "TokenNotListed",
      [s.ceur.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(
        s,
        alice,
        1n,
        {},
        { tokens: { tokenA: pair.tokenB.address, tokenB: pair.tokenA.address } }
      ),
      plans,
      "UnorderedPair",
      [pair.tokenB.address, pair.tokenA.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(s, alice, 1n, {}, { tokens: { tokenA: cusdt.address, tokenB: cusdt.address } }),
      plans,
      "UnorderedPair",
      [cusdt.address, cusdt.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(s, alice, 1n, { interval: HOUR - 1n }),
      plans,
      "IntervalTooShort",
      [HOUR - 1n, HOUR]
    );
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(s, alice, 1n, { endsAt: t }),
      plans,
      "EndInPast",
      [t]
    );
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.run([999n, []], { account: bob }),
      plans,
      "PlanNotActive",
      [999n]
    );
  });

  void it("refuses amounts hidden for another account", async () => {
    await assert.rejects(startPlan(s, alice, 1n, {}, { encryptedBy: bob }));
  });

  void it("reverts the run when the caller cannot take its change back", async () => {
    await startPlan(s, alice, parseUnits("1", 6), { amountPerRun: parseUnits("1", 6) });
    const planId = await lastPlanId(s);
    const caller = await env.viem.deployContract("RejectingCaller");
    await setBitcoin(s);
    const data = encodeFunctionData({ abi: plans.abi, functionName: "run", args: [planId, []] });
    await assertions.revertWithCustomError(
      caller.write.forward([plans.address, data], { value: 1n }),
      caller,
      "CallFailed"
    );
    await caller.write.forward([plans.address, data]);
  });
});

void describe("TintPlans limits and administration", async () => {
  const s = await setupJobs();
  const { env, plans, cusdt } = s;
  const { assertions } = env.viem;
  const wallets = await env.viem.getWalletClients();
  const alice = env.alice.account;

  void it("caps active plans in total", async () => {
    const accounts = wallets.slice(1, 18).map((wallet) => wallet.account);
    for (const account of accounts)
      await give(s, s.usdt, cusdt, account.address, parseUnits("10", 6));
    let created = 0;
    for (const account of accounts) {
      for (let i = 0; i < 3 && created < 50; i++, created++) await startPlan(s, account, 1n);
    }
    assert.equal((await plans.read.activePlans()).length, 50);
    const last = accounts[accounts.length - 1];
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(s, last, 1n),
      plans,
      "TooManyInTotal",
      [50n]
    );
  });

  void it("pauses new plans and runs but never cancels", async () => {
    const asAlice = { account: alice };
    await assertions.revertWithCustomError(
      plans.write.pause(asAlice),
      plans,
      "OwnableUnauthorizedAccount"
    );
    await plans.write.pause();
    await assertions.revertWithCustomError(startPlan(s, alice, 1n), plans, "EnforcedPause");
    const [planId] = await plans.read.activePlans();
    await assertions.revertWithCustomError(plans.write.run([planId, []]), plans, "EnforcedPause");
    await plans.write.cancel([planId], asAlice);
    await assertions.revertWithCustomError(
      plans.write.unpause(asAlice),
      plans,
      "OwnableUnauthorizedAccount"
    );
    await plans.write.unpause();
    assert.equal(await plans.read.paused(), false);
  });

  void it("starts with a pool, upgrades only by the owner and reports its version", async () => {
    assert.equal((await plans.read.pool()).toLowerCase(), s.pool.address.toLowerCase());
    assert.equal(await plans.read.version(), "2.0.0");
    await assert.rejects(
      env.api.deployProxy("TintPlans", [env.owner.account.address, ZERO], { kind: "uups" })
    );
    const next = await env.viem.deployContract("TintPlans");
    await assertions.revertWithCustomError(
      plans.write.upgradeToAndCall([next.address, "0x"], { account: alice }),
      plans,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      plans.write.upgradeToAndCall([ZERO, "0x"]),
      plans,
      "ZeroAddress"
    );
    await plans.write.upgradeToAndCall([next.address, "0x"]);
    assert.equal((await plans.read.activePlans()).length, 49);
  });
});

void describe("TintPlans length and clean-up", async () => {
  const s = await setupJobs();
  const { env, plans, cusdt, cbtc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  const pair = sorted(s, cusdt, cbtc);
  await give(s, s.usdt, cusdt, alice.address, parseUnits("1000", 6));

  void it("refuses a plan that ends more than 366 days away or runs less than once in that time", async () => {
    const longest = await plans.read.MAX_DURATION();
    assert.equal(longest, 366n * DAY);
    await assertions.revertWithCustomError(
      startPlan(s, alice, 1n, { endsAt: (await now(env)) + longest + DAY }),
      plans,
      "EndTooFar"
    );
    await assertions.revertWithCustomErrorWithArgs(
      startPlan(s, alice, 1n, { interval: longest + 1n }),
      plans,
      "IntervalTooLong",
      [longest + 1n, longest]
    );
    await startPlan(s, alice, 1n, { endsAt: (await now(env)) + longest - DAY, interval: longest });
    assert.equal(await plans.read.activeCountOf([alice.address]), 1n);
  });

  void it("lets the contract owner cancel any plan and always returns the rest to the plan owner", async () => {
    await startPlan(s, alice, parseUnits("40", 6));
    const planId = await lastPlanId(s);
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.cancel([planId], { account: bob }),
      plans,
      "NotPlanOwner",
      [planId, bob.address]
    );
    const before = await balance(s, cusdt, alice.address);
    const hash = await plans.write.cancel([planId]);
    const [event] = (await events(s, hash)).filter((log) => log.eventName === "PlanCancelled");
    assert.equal(event.args.caller.toLowerCase(), env.owner.account.address.toLowerCase());
    const returned = pair.sellsA ? event.args.returnedA : event.args.returnedB;
    assert.equal(await decrypt(env, returned, cusdt.address, alice.address), parseUnits("40", 6));
    await assert.rejects(decrypt(env, returned, cusdt.address, env.owner.account.address));
    assert.equal(await balance(s, cusdt, alice.address), before + parseUnits("40", 6));
    assert.equal(await balance(s, cusdt, env.owner.account.address), 0n);
    assert.equal(await plans.read.activeCountOf([alice.address]), 1n);
  });
});
