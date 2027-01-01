import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeFunctionData, parseEventLogs, parseUnits } from "viem";
import { decrypt } from "../fixtures.js";
import { now, ZERO } from "../helpers.js";
import {
  type Account,
  balance,
  bitcoinUpdate,
  DAY,
  fund,
  give,
  HOUR,
  type Jobs,
  type PlanTerms,
  planData,
  setBitcoin,
  setupJobs,
} from "../jobs.js";

const MAX_HCU_PER_TX = 20_000_000;
const MAX_HCU_DEPTH_PER_TX = 5_000_000;

async function createPlan(
  s: Jobs,
  account: Account,
  budget: bigint,
  terms: Partial<PlanTerms> = {}
) {
  const data = await planData(s, account, {
    tokenOut: terms.tokenOut ?? s.cbtc.address,
    interval: terms.interval ?? DAY,
    endsAt: terms.endsAt ?? (await now(s.env)) + 30n * DAY,
    amountPerRun: terms.amountPerRun ?? parseUnits("100", 6),
  });
  return fund(s, s.cusdt, account, s.plans.address, budget, data);
}

async function lastPlanId(s: Jobs) {
  const ids = await s.plans.read.activePlans();
  return ids[ids.length - 1];
}

async function hidden(s: Jobs, planId: bigint, who: `0x${string}`) {
  const plan = await s.plans.read.planOf([planId]);
  return {
    perRun: await decrypt(s.env, plan.amountPerRun, s.plans.address, who),
    left: await decrypt(s.env, plan.budgetLeft, s.plans.address, who),
  };
}

async function runPlan(s: Jobs, planId: bigint, account: Account) {
  await setBitcoin(s);
  return s.plans.write.run([planId, []], { account });
}

void describe("TintPlans", async () => {
  const s = await setupJobs();
  const { env, plans, cusdt, cbtc } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  await give(s, s.usdt, cusdt, alice.address, parseUnits("100000", 6));

  void it("books the budget that arrived and keeps the amounts readable only by the owner", async () => {
    const start = await now(env);
    await assertions.emit(
      createPlan(s, alice, parseUnits("250", 6), { endsAt: start + 30n * DAY }),
      plans,
      "PlanCreated"
    );
    const planId = await lastPlanId(s);
    const plan = await plans.read.planOf([planId]);
    assert.equal(plan.owner.toLowerCase(), alice.address.toLowerCase());
    assert.equal(plan.tokenIn.toLowerCase(), cusdt.address.toLowerCase());
    assert.equal(plan.tokenOut.toLowerCase(), cbtc.address.toLowerCase());
    assert.equal(plan.interval, DAY);
    assert.equal(plan.active, true);
    assert.deepEqual(await hidden(s, planId, alice.address), {
      perRun: parseUnits("100", 6),
      left: parseUnits("250", 6),
    });
    assert.equal(await plans.read.activeCountOf([alice.address]), 1n);
    assert.equal(await balance(s, cusdt, alice.address), parseUnits("99750", 6));
    for (const reader of [bob.address, env.owner.account.address]) {
      await assert.rejects(decrypt(env, plan.amountPerRun, plans.address, reader));
      await assert.rejects(decrypt(env, plan.budgetLeft, plans.address, reader));
    }
  });

  void it("runs when due for anyone, sends the result to the owner and never spends past the budget", async () => {
    const planId = await lastPlanId(s);
    await assertions.emit(runPlan(s, planId, bob), plans, "PlanRan");
    assert.equal(await balance(s, cbtc, alice.address), 1994n);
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
    assert.equal(await balance(s, cbtc, alice.address), 1994n * 2n + 997n);
    assert.equal((await hidden(s, planId, alice.address)).left, 0n);
    const handle = await cbtc.read.confidentialBalanceOf([alice.address]);
    await assert.rejects(decrypt(env, handle, cbtc.address, bob.address));
  });

  void it("returns the budget it could not swap", async () => {
    await createPlan(s, alice, parseUnits("60000", 6), { amountPerRun: parseUnits("60000", 6) });
    const planId = await lastPlanId(s);
    const btcBefore = await balance(s, cbtc, alice.address);
    await runPlan(s, planId, bob);
    assert.equal(await balance(s, cbtc, alice.address), btcBefore);
    assert.equal((await hidden(s, planId, alice.address)).left, parseUnits("60000", 6));
  });

  void it("refreshes prices in the run, charges the price fee and refunds the rest", async () => {
    await createPlan(s, alice, parseUnits("10", 6), { amountPerRun: parseUnits("10", 6) });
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
    const { globalHCU, maxHCUDepth } = await env.fhevm.computeTransactionHCU(hash);
    assert.ok(globalHCU <= MAX_HCU_PER_TX, `run used ${globalHCU} HCU`);
    assert.ok(maxHCUDepth <= MAX_HCU_DEPTH_PER_TX, `run reached depth ${maxHCUDepth}`);
  });

  void it("caps active plans per account", async () => {
    assert.equal(await plans.read.activeCountOf([alice.address]), 3n);
    await assertions.revertWithCustomErrorWithArgs(
      createPlan(s, alice, 1n),
      plans,
      "TooManyActive",
      [alice.address, 3n]
    );
  });

  void it("lets only the owner cancel before the end, and returns the rest", async () => {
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
    const receipt = await (await env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
    const [event] = parseEventLogs({
      abi: plans.abi,
      logs: receipt.logs,
      eventName: "PlanCancelled",
    });
    assert.equal(event.args.planId, planId);
    assert.equal(event.args.caller.toLowerCase(), alice.address.toLowerCase());
    assert.equal(await decrypt(env, event.args.returned, cusdt.address, alice.address), left);
    await assert.rejects(decrypt(env, event.args.returned, cusdt.address, bob.address));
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
    const endsAt = (await now(env)) + 2n * HOUR;
    await createPlan(s, alice, parseUnits("5", 6), { endsAt, interval: HOUR });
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

  void it("refuses bad terms and tokens the pool does not list", async () => {
    const t = await now(env);
    await assertions.revertWithCustomErrorWithArgs(
      createPlan(s, alice, 1n, { tokenOut: s.ceur.address }),
      plans,
      "TokenNotListed",
      [s.ceur.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      createPlan(s, alice, 1n, { tokenOut: cusdt.address }),
      plans,
      "SameToken",
      [cusdt.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      createPlan(s, alice, 1n, { interval: HOUR - 1n }),
      plans,
      "IntervalTooShort",
      [HOUR - 1n, HOUR]
    );
    await assertions.revertWithCustomErrorWithArgs(
      createPlan(s, alice, 1n, { endsAt: t }),
      plans,
      "EndInPast",
      [t]
    );
    await give(s, s.eur, s.ceur, alice.address, 10n);
    const data = await planData(s, alice, {
      tokenOut: cbtc.address,
      interval: DAY,
      endsAt: t + DAY,
      amountPerRun: 1n,
    });
    await assertions.revertWithCustomErrorWithArgs(
      fund(s, s.ceur, alice, plans.address, 1n, data),
      plans,
      "TokenNotListed",
      [s.ceur.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.run([999n, []], { account: bob }),
      plans,
      "PlanNotActive",
      [999n]
    );
  });

  void it("refuses another account's amount per run", async () => {
    const data = await planData(s, bob, {
      tokenOut: cbtc.address,
      interval: DAY,
      endsAt: (await now(env)) + DAY,
      amountPerRun: 1n,
    });
    await assert.rejects(fund(s, cusdt, alice, plans.address, 1n, data));
  });

  void it("reverts the run when the caller cannot take its change back", async () => {
    await createPlan(s, alice, parseUnits("1", 6), { amountPerRun: parseUnits("1", 6) });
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
      for (let i = 0; i < 3 && created < 50; i++, created++) await createPlan(s, account, 1n);
    }
    assert.equal((await plans.read.activePlans()).length, 50);
    const last = accounts[accounts.length - 1];
    await assertions.revertWithCustomErrorWithArgs(
      createPlan(s, last, 1n),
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
    await assertions.revertWithCustomError(createPlan(s, alice, 1n), plans, "EnforcedPause");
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
    assert.equal(await plans.read.version(), "1.1.0");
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
  const { env, plans, cusdt } = s;
  const { assertions } = env.viem;
  const alice = env.alice.account;
  const bob = env.bob.account;
  await give(s, s.usdt, cusdt, alice.address, parseUnits("1000", 6));

  void it("refuses a plan that ends more than 366 days away or runs less than once in that time", async () => {
    const longest = await plans.read.MAX_DURATION();
    assert.equal(longest, 366n * DAY);
    await assertions.revertWithCustomError(
      createPlan(s, alice, 1n, { endsAt: (await now(env)) + longest + DAY }),
      plans,
      "EndTooFar"
    );
    await assertions.revertWithCustomErrorWithArgs(
      createPlan(s, alice, 1n, { interval: longest + 1n }),
      plans,
      "IntervalTooLong",
      [longest + 1n, longest]
    );
    await createPlan(s, alice, 1n, { endsAt: (await now(env)) + longest - DAY, interval: longest });
    assert.equal(await plans.read.activeCountOf([alice.address]), 1n);
  });

  void it("lets the contract owner cancel any plan and always returns the rest to the plan owner", async () => {
    await createPlan(s, alice, parseUnits("40", 6));
    const planId = await lastPlanId(s);
    await assertions.revertWithCustomErrorWithArgs(
      plans.write.cancel([planId], { account: bob }),
      plans,
      "NotPlanOwner",
      [planId, bob.address]
    );
    const before = await balance(s, cusdt, alice.address);
    const hash = await plans.write.cancel([planId]);
    const receipt = await (await env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
    const [event] = parseEventLogs({
      abi: plans.abi,
      logs: receipt.logs,
      eventName: "PlanCancelled",
    });
    assert.equal(event.args.caller.toLowerCase(), env.owner.account.address.toLowerCase());
    assert.equal(
      await decrypt(env, event.args.returned, cusdt.address, alice.address),
      parseUnits("40", 6)
    );
    await assert.rejects(
      decrypt(env, event.args.returned, cusdt.address, env.owner.account.address)
    );
    assert.equal(await balance(s, cusdt, alice.address), before + parseUnits("40", 6));
    assert.equal(await balance(s, cusdt, env.owner.account.address), 0n);
    assert.equal(await plans.read.activeCountOf([alice.address]), 1n);
  });
});
