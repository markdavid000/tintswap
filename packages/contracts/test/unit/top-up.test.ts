import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEther } from "viem";
import { TOP_UP } from "../../config/top-up.js";
import { planTopUp, poolWindow } from "../../scripts/top-up-plan.js";
import { runTopUp } from "../../scripts/top-up-run.js";
import { connect, decrypt, deployWrapper } from "../fixtures.js";

const ether = (value: string) => parseEther(value);
const MONDAY = 1_799_625_600n;
const HOUR = 3_600n;

void describe("deciding a top-up", () => {
  void it("refills a faucet below the floor up to the target", () => {
    const plan = planTopUp({
      funding: ether("1"),
      faucet: ether("0.04"),
      relayer: null,
      poolDue: false,
    });
    assert.equal(plan.faucet, TOP_UP.faucetTarget - ether("0.04"));
    assert.equal(plan.pool, 0n);
  });

  void it("leaves a faucet at or above the floor alone", () => {
    const plan = planTopUp({
      funding: ether("1"),
      faucet: TOP_UP.faucetFloor,
      relayer: null,
      poolDue: false,
    });
    assert.equal(plan.faucet, 0n);
  });

  void it("never takes the funding wallet below its reserve", () => {
    const funding = TOP_UP.fundingReserve + ether("0.05");
    const plan = planTopUp({ funding, faucet: 0n, relayer: null, poolDue: false });
    assert.equal(plan.faucet, ether("0.05"));
    assert.equal(
      planTopUp({ funding: TOP_UP.fundingReserve, faucet: 0n, relayer: null, poolDue: true })
        .faucet,
      0n
    );
    assert.equal(
      planTopUp({ funding: ether("0.001"), faucet: 0n, relayer: null, poolDue: false }).faucet,
      0n
    );
  });

  void it("adds the weekly pool amount only when it is due", () => {
    assert.equal(
      planTopUp({ funding: ether("1"), faucet: ether("1"), relayer: null, poolDue: true }).pool,
      TOP_UP.poolAmount
    );
    assert.equal(
      planTopUp({ funding: ether("1"), faucet: ether("1"), relayer: null, poolDue: false }).pool,
      0n
    );
  });

  void it("puts the faucet first when there is not enough for both", () => {
    const funding = TOP_UP.fundingReserve + TOP_UP.faucetTarget + TOP_UP.poolAmount - 1n;
    const plan = planTopUp({ funding, faucet: 0n, relayer: null, poolDue: true });
    assert.equal(plan.faucet, TOP_UP.faucetTarget);
    assert.equal(plan.pool, 0n);
  });

  void it("refills the relayer's fee money after the faucet, before the pool", () => {
    const plan = planTopUp({
      funding: ether("1"),
      faucet: ether("1"),
      relayer: ether("0.001"),
      poolDue: true,
    });
    assert.equal(plan.relayer, TOP_UP.relayerTarget - ether("0.001"));
    assert.equal(plan.pool, TOP_UP.poolAmount);
    assert.equal(
      planTopUp({
        funding: ether("1"),
        faucet: ether("1"),
        relayer: TOP_UP.relayerFloor,
        poolDue: false,
      }).relayer,
      0n
    );
    const tight = TOP_UP.fundingReserve + TOP_UP.faucetTarget + TOP_UP.relayerTarget;
    const plan2 = planTopUp({ funding: tight, faucet: 0n, relayer: 0n, poolDue: true });
    assert.equal(plan2.faucet, TOP_UP.faucetTarget);
    assert.equal(plan2.relayer, TOP_UP.relayerTarget);
    assert.equal(plan2.pool, 0n);
    const short = TOP_UP.fundingReserve + TOP_UP.faucetTarget + ether("0.002");
    assert.equal(
      planTopUp({ funding: short, faucet: 0n, relayer: 0n, poolDue: false }).relayer,
      ether("0.002")
    );
  });

  void it("refills the keeper after the relayer, before the pool", () => {
    const plan = planTopUp({
      funding: ether("1"),
      faucet: ether("1"),
      relayer: ether("1"),
      keeper: ether("0.01"),
      poolDue: true,
    });
    assert.equal(plan.keeper, TOP_UP.keeperTarget - ether("0.01"));
    assert.equal(plan.pool, TOP_UP.poolAmount);
    const short = TOP_UP.fundingReserve + TOP_UP.faucetTarget + ether("0.003");
    const tight = planTopUp({
      funding: short,
      faucet: 0n,
      relayer: null,
      keeper: 0n,
      poolDue: true,
    });
    assert.equal(tight.keeper, ether("0.003"));
    assert.equal(tight.pool, 0n);
    assert.equal(
      planTopUp({
        funding: ether("1"),
        faucet: ether("1"),
        relayer: null,
        keeper: TOP_UP.keeperFloor,
        poolDue: false,
      }).keeper,
      0n
    );
  });

  void it("opens the pool window at the start of each week, for a few hours", () => {
    assert.deepEqual(poolWindow(MONDAY), { open: true, start: MONDAY });
    assert.deepEqual(poolWindow(MONDAY + HOUR * 2n), { open: true, start: MONDAY });
    assert.equal(poolWindow(MONDAY + TOP_UP.poolWindowSeconds).open, false);
    assert.equal(poolWindow(MONDAY - 1n).open, false);
    assert.deepEqual(poolWindow(MONDAY + 7n * 24n * HOUR + 5n), {
      open: true,
      start: MONDAY + 7n * 24n * HOUR,
    });
  });
});

void describe("running a top-up", async () => {
  const env = await connect();
  const publicClient = await env.viem.getPublicClient();
  const funder = env.bob;
  const faucet = env.carol.account.address;
  const pool = env.alice.account.address;
  const wbnb = await env.viem.deployContract("MockWBNB");
  const cwbnb = await deployWrapper(env, wbnb.address, "Confidential WBNB", "cWBNB");
  const relayer = (await env.viem.getWalletClients())[11].account.address;
  await env.networkHelpers.setBalance(relayer, ether("1"));
  const targets = { faucet, pool, relayer, wbnb: wbnb.address, cwbnb: cwbnb.address };
  const balance = (address: `0x${string}`) => publicClient.getBalance({ address });

  void it("refills the faucet and wraps the weekly amount into the pool's reserve", async () => {
    await env.networkHelpers.setBalance(faucet, ether("0.03"));
    await env.networkHelpers.time.setNextBlockTimestamp(MONDAY + HOUR);
    await env.networkHelpers.mine();
    const result = await runTopUp(publicClient, funder, targets);
    assert.equal(result.faucet, TOP_UP.faucetTarget - ether("0.03"));
    assert.equal(result.pool, TOP_UP.poolAmount);
    assert.equal(await balance(faucet), TOP_UP.faucetTarget);
    const handle = await cwbnb.read.confidentialBalanceOf([pool]);
    assert.equal(await decrypt(env, handle, cwbnb.address, pool), 20_000n);
  });

  void it("does not wrap into the pool twice in the same week", async () => {
    await env.networkHelpers.time.increase(HOUR);
    const result = await runTopUp(publicClient, funder, targets);
    assert.equal(result.pool, 0n);
    assert.equal(result.faucet, 0n);
  });

  void it("refills the relayer when it runs low, and skips it when there is none", async () => {
    await env.networkHelpers.setBalance(relayer, ether("0.001"));
    const result = await runTopUp(publicClient, funder, targets);
    assert.equal(result.relayer, TOP_UP.relayerTarget - ether("0.001"));
    assert.equal(await balance(relayer), TOP_UP.relayerTarget);
    await env.networkHelpers.setBalance(relayer, 0n);
    assert.equal((await runTopUp(publicClient, funder, { ...targets, relayer: null })).relayer, 0n);
  });

  void it("refills the keeper wallet when it runs low", async () => {
    const keeper = (await env.viem.getWalletClients())[12].account.address;
    await env.networkHelpers.setBalance(keeper, ether("0.001"));
    const result = await runTopUp(publicClient, funder, { ...targets, keeper });
    assert.equal(result.keeper, TOP_UP.keeperTarget - ether("0.001"));
    assert.equal(await balance(keeper), TOP_UP.keeperTarget);
  });

  void it("wraps again the next week", async () => {
    await env.networkHelpers.time.setNextBlockTimestamp(MONDAY + 7n * 24n * HOUR + HOUR);
    await env.networkHelpers.mine();
    assert.equal((await runTopUp(publicClient, funder, targets)).pool, TOP_UP.poolAmount);
  });
});
