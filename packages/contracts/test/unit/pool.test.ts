import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeFunctionData, keccak256, parseEventLogs, parseUnits, toHex } from "viem";
import {
  connect,
  decrypt,
  deployTestTokens,
  deployWrapper,
  encrypt,
  PRICE,
  type Env,
} from "../fixtures.js";
import { deployPrices, now, pythUpdate, ZERO } from "../helpers.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));
const TSLA = "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1" as const;
const FAR_FUTURE = 2n ** 47n;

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
  const { pyth, prices } = await deployPrices(env, 3n);
  const btcFeed = await env.viem.deployContract("MockChainlinkFeed", [8, PRICE("50000")]);
  await prices.write.setFixedSource([cusdt.address, PRICE("1")]);
  await prices.write.setChainlinkSource([cbtc.address, btcFeed.address, 3600n]);
  await prices.write.setPythSource([ctsla.address, TSLA, 4n * 86400n]);
  const proxy = await env.api.deployProxy(
    "TintSwapPool",
    [env.owner.account.address, prices.address, 30],
    {
      kind: "uups",
    }
  );
  const pool = await env.viem.getContractAt("TintSwapPool", proxy.address);
  for (const token of [cusdt, cbtc, ctsla]) await pool.write.listToken([token.address]);
  return { env, usdt, btc, tsla, cusdt, cbtc, ctsla, pyth, prices, btcFeed, pool };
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
  return decrypt(s.env, await wrapper.read.confidentialBalanceOf([who]), wrapper.address, who);
}

async function swap(
  s: Setup,
  from: Wrapper,
  to: Wrapper,
  amount: bigint,
  account = s.env.alice.account,
  quotedAt = 0n
) {
  const input = await encrypt(s.env, amount, s.pool.address, account.address);
  return s.pool.write.swap(
    [from.address, to.address, input.externalEuint64, input.inputProof, quotedAt, []],
    { account }
  );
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
  await cusdt.write.setOperator([pool.address, Number(FAR_FUTURE)], { account: alice });

  void it("swaps at the listed prices minus the fee, and only the swapper can read the result", async () => {
    const hash = await swap(s, cusdt, cbtc, parseUnits("1000", 6));
    assert.equal(await balance(s, cbtc, alice.address), 19_940n);
    assert.equal(await balance(s, cusdt, alice.address), parseUnits("4000", 6));
    const handle = await cbtc.read.confidentialBalanceOf([alice.address]);
    await assert.rejects(decrypt(env, handle, cbtc.address, bob.address));
    await assert.rejects(decrypt(env, handle, cbtc.address, env.owner.account.address));
    const receipt = await (await env.viem.getPublicClient()).waitForTransactionReceipt({ hash });
    const [event] = parseEventLogs({ abi: pool.abi, logs: receipt.logs, eventName: "Swapped" });
    assert.deepEqual(Object.keys(event.args).sort(), ["tokenIn", "tokenOut", "user"]);
  });

  void it("moves the reserves by exactly the swapped amounts", async () => {
    assert.equal(await reserve(s, cusdt), parseUnits("101000", 6));
    assert.equal(await reserve(s, cbtc), 1_000_000n - 19_940n);
  });

  void it("swaps nothing when the amount is more than the swapper holds", async () => {
    await swap(s, cusdt, cbtc, parseUnits("999999", 6));
    assert.equal(await balance(s, cusdt, alice.address), parseUnits("4000", 6));
    assert.equal(await balance(s, cbtc, alice.address), 19_940n);
  });

  void it("returns the input and pays nothing when the pool cannot cover the swap", async () => {
    await swap(s, cusdt, cbtc, parseUnits("4000", 6));
    assert.equal(await balance(s, cbtc, alice.address), 19_940n + 79_760n);
    assert.equal(await balance(s, cusdt, alice.address), 0n);
    await give(env, usdt, cusdt, alice.address, parseUnits("100000", 6));
    await swap(s, cusdt, cbtc, parseUnits("100000", 6));
    assert.equal(await balance(s, cusdt, alice.address), parseUnits("100000", 6));
    assert.equal(await balance(s, cbtc, alice.address), 99_700n);
    assert.equal(await reserve(s, cbtc), 1_000_000n - 99_700n);
  });

  void it("refuses a price older than the quote, unlisted tokens and the same token twice", async () => {
    const t = await now(env);
    await s.btcFeed.write.set([PRICE("50000"), t - 10n]);
    const input = await encrypt(env, 1n, pool.address, alice.address);
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap(
        [cusdt.address, cbtc.address, input.externalEuint64, input.inputProof, t, []],
        { account: alice }
      ),
      pool,
      "PriceOlderThanQuote",
      [cbtc.address, t - 10n, t]
    );
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap(
        [usdt.address, cbtc.address, input.externalEuint64, input.inputProof, 0n, []],
        { account: alice }
      ),
      pool,
      "TokenNotListed",
      [usdt.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap(
        [cusdt.address, usdt.address, input.externalEuint64, input.inputProof, 0n, []],
        { account: alice }
      ),
      pool,
      "TokenNotListed",
      [usdt.address]
    );
    await assertions.revertWithCustomError(
      pool.write.swap(
        [cusdt.address, cusdt.address, input.externalEuint64, input.inputProof, 0n, []],
        { account: alice }
      ),
      pool,
      "SameToken"
    );
  });

  void it("refreshes a stock price in the same swap, charges Pyth's fee and refunds the rest", async () => {
    await give(env, s.tsla, s.ctsla, pool.address, parseUnits("100", 18));
    const update = await pythUpdate(s.pyth, TSLA, 41_234_000n, -5, await now(env));
    const fee = await s.prices.read.pythUpdateFee([[update]]);
    const input = await encrypt(env, parseUnits("412.34", 6), pool.address, alice.address);
    await assertions.revertWithCustomErrorWithArgs(
      pool.write.swap(
        [cusdt.address, s.ctsla.address, input.externalEuint64, input.inputProof, 0n, [update]],
        {
          account: alice,
          value: fee - 1n,
        }
      ),
      pool,
      "UpdateFeeTooLow",
      [fee - 1n, fee]
    );
    const client = await env.viem.getPublicClient();
    const before = await client.getBalance({ address: alice.address });
    const hash = await pool.write.swap(
      [cusdt.address, s.ctsla.address, input.externalEuint64, input.inputProof, 0n, [update]],
      { account: alice, value: fee + 1000n }
    );
    const receipt = await client.waitForTransactionReceipt({ hash });
    const after = await client.getBalance({ address: alice.address });
    assert.equal(before - after - receipt.gasUsed * receipt.effectiveGasPrice, fee);
    assert.equal(await balance(s, s.ctsla, alice.address), 997_000n);
  });

  void it("refunds BNB sent without price updates", async () => {
    await s.btcFeed.write.set([PRICE("50000"), await now(env)]);
    const client = await env.viem.getPublicClient();
    const before = await client.getBalance({ address: alice.address });
    const input = await encrypt(env, 1_000_000n, pool.address, alice.address);
    const hash = await pool.write.swap(
      [cusdt.address, cbtc.address, input.externalEuint64, input.inputProof, 0n, []],
      {
        account: alice,
        value: 5000n,
      }
    );
    const receipt = await client.waitForTransactionReceipt({ hash });
    const after = await client.getBalance({ address: alice.address });
    assert.equal(before - after, receipt.gasUsed * receipt.effectiveGasPrice);
  });

  void it("reverts the whole swap when change cannot be returned", async () => {
    const caller = await env.viem.deployContract("RejectingCaller");
    await give(env, usdt, cusdt, caller.address, 1_000_000n);
    await caller.write.forward([
      cusdt.address,
      encodeFunctionData({
        abi: cusdt.abi,
        functionName: "setOperator",
        args: [pool.address, Number(FAR_FUTURE)],
      }),
    ]);
    const input = await encrypt(env, 1_000_000n, pool.address, caller.address);
    const data = encodeFunctionData({
      abi: pool.abi,
      functionName: "swap",
      args: [cusdt.address, cbtc.address, input.externalEuint64, input.inputProof, 0n, []],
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
    const input = await encrypt(env, 1n, pool.address, alice.address);
    await assertions.revertWithCustomError(
      pool.write.swap(
        [cusdt.address, cbtc.address, input.externalEuint64, input.inputProof, 0n, []],
        asAlice
      ),
      pool,
      "EnforcedPause"
    );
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
    assert.equal(await upgraded.read.version(), "1.0.0");
  });
});
