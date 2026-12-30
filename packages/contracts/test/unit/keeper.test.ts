import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseUnits } from "viem";
import { PRICE } from "../fixtures.js";
import { now } from "../helpers.js";
import { runKeeper } from "../../scripts/keeper-run.js";
import { readProUpdate } from "../../scripts/pyth-pro.js";
import {
  balance,
  BTC_FEED,
  DAY,
  fund,
  give,
  HOUR,
  orderData,
  planData,
  setupJobs,
} from "../jobs.js";
import { pythUpdate } from "../helpers.js";

void describe("the keeper", async () => {
  const s = await setupJobs();
  const { env, cusdt, cbtc } = s;
  const alice = env.alice.account;
  const keeper = env.carol;
  const publicClient = await env.viem.getPublicClient();
  await give(s, s.usdt, cusdt, alice.address, parseUnits("1000", 6));
  await give(s, s.btc, cbtc, alice.address, parseUnits("0.01", 8));
  const asked: number[][] = [];
  let usd = "50000";
  const finalized: bigint[][] = [];
  const deps = {
    fetchUpdate: async (feeds: readonly number[]) => {
      asked.push([...feeds]);
      return pythUpdate(BTC_FEED, PRICE(usd), -8, await now(env));
    },
    finalizeProofs: async (ids: readonly bigint[]) => {
      finalized.push([...ids]);
      await Promise.resolve();
    },
  };
  const targets = {
    pool: s.pool.address,
    plans: s.plans.address,
    limitOrders: s.orders.address,
    proofs: s.proofs.address,
    feeds: { [cbtc.address.toLowerCase()]: 1 },
  };

  void it("does nothing when nothing is due", async () => {
    const report = await runKeeper(publicClient, keeper, targets, deps);
    assert.deepEqual(report.failures, []);
    assert.equal(report.ran.length + report.tried.length, 0);
  });

  void it("runs due plans and tries open orders with a fresh price, then skips plans not due", async () => {
    const t = await now(env);
    const plan = await planData(s, alice, {
      tokenOut: cbtc.address,
      interval: DAY,
      endsAt: t + 2n * DAY,
      amountPerRun: parseUnits("100", 6),
    });
    await fund(s, cusdt, alice, s.plans.address, parseUnits("200", 6), plan);
    const order = await orderData(s, alice, {
      tokenOut: cusdt.address,
      side: 0,
      expiresAt: t + HOUR,
      limitPrice: PRICE("55000"),
    });
    await fund(s, cbtc, alice, s.orders.address, 10_000n, order);
    usd = "56000";
    const report = await runKeeper(publicClient, keeper, targets, deps);
    assert.deepEqual(report.failures, []);
    assert.deepEqual(report.ran, [1n]);
    assert.deepEqual(report.tried, [1n]);
    assert.deepEqual(asked.at(-1), [1]);
    assert.equal(
      await balance(s, cbtc, alice.address),
      parseUnits("0.01", 8) / 100n - 10_000n + 1780n
    );
    const again = await runKeeper(publicClient, keeper, targets, deps);
    assert.deepEqual(again.ran, []);
    assert.deepEqual(again.tried, [1n]);
  });

  void it("returns what is left in ended plans and expired orders", async () => {
    await env.networkHelpers.time.increase(Number(3n * DAY));
    const usdtBefore = await balance(s, cusdt, alice.address);
    const report = await runKeeper(publicClient, keeper, targets, deps);
    assert.deepEqual(report.closedPlans, [1n]);
    assert.deepEqual(report.closedOrders, [1n]);
    assert.equal(await balance(s, cusdt, alice.address), usdtBefore + parseUnits("100", 6));
    assert.deepEqual(await s.plans.read.activePlans(), []);
    assert.deepEqual(await s.orders.read.openOrders(), []);
  });

  void it("records a failed job and carries on", async () => {
    const t = await now(env);
    const plan = await planData(s, alice, {
      tokenOut: cbtc.address,
      interval: DAY,
      endsAt: t + DAY,
      amountPerRun: 1n,
    });
    await fund(s, cusdt, alice, s.plans.address, 1n, plan);
    const failing = {
      ...deps,
      fetchUpdate: () => Promise.reject(new Error("price service down")),
    };
    const report = await runKeeper(publicClient, keeper, targets, failing);
    assert.equal(report.failures.length, 1);
    assert.match(report.failures[0], /price service down/);
  });

  void it("asks for waiting proofs to be finalized", async () => {
    const { ACLAddress } = await env.fhevm.getCoprocessorConfig(s.proofs.address);
    const handle = await cusdt.read.confidentialBalanceOf([alice.address]);
    await env.alice.writeContract({
      address: ACLAddress,
      abi: [
        {
          type: "function",
          name: "allow",
          stateMutability: "nonpayable",
          inputs: [
            { name: "handle", type: "bytes32" },
            { name: "account", type: "address" },
          ],
          outputs: [],
        },
      ],
      functionName: "allow",
      args: [handle, s.proofs.address],
    });
    await s.proofs.write.prove([cusdt.address, 1n], { account: alice });
    const report = await runKeeper(
      publicClient,
      keeper,
      { ...targets, plans: null, limitOrders: null },
      deps
    );
    assert.deepEqual(report.pendingProofs, [1n]);
    assert.deepEqual(finalized.at(-1), [1n]);
  });

  void it("reads a Pyth Pro update and refuses a reply without one", () => {
    assert.equal(readProUpdate({ evm: { data: "abcd" } }), "0xabcd");
    assert.throws(() => readProUpdate({ evm: { data: "zz" } }));
    assert.throws(() => readProUpdate({}));
  });
});
