import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeFunctionData, keccak256, parseEther, parseUnits, toHex } from "viem";
import { connect, DAY, decrypt, deployTestTokens, deployWrapper } from "../fixtures.js";
import { now, ZERO } from "../helpers.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));

void describe("TintFaucet", async () => {
  const env = await connect();
  const { assertions } = env.viem;
  const { make } = await deployTestTokens(env);
  const usdt = await make("Test Tether USD", "tUSDT", 6);
  const cusdt = await deployWrapper(env, usdt.address, "Confidential Test USDT", "ctUSDT");
  const usdc = await env.viem.deployContract("MockOpenMintToken");
  const cusdc = await deployWrapper(env, usdc.address, "Confidential USDC Mock", "cUSDCMock");
  const proxy = await env.api.deployProxy("TintFaucet", [env.owner.account.address, DAY], {
    kind: "uups",
  });
  const faucet = await env.viem.getContractAt("TintFaucet", proxy.address);
  await usdt.write.grantRole([MINTER_ROLE, faucet.address]);
  const drop = parseUnits("1000", 6);
  await faucet.write.setDrop([usdt.address, cusdt.address, drop]);
  await faucet.write.setDrop([usdc.address, cusdc.address, drop]);
  const alice = env.alice.account;
  const bob = env.bob.account;

  void it("gives a public drop once per cooldown, to the exact second", async () => {
    await assertions.emitWithArgs(
      faucet.write.claim([usdt.address], { account: alice }),
      faucet,
      "Claimed",
      [alice.address, usdt.address, drop]
    );
    assert.equal(await usdt.read.balanceOf([alice.address]), drop);
    const nextAt = await faucet.read.nextClaimAt([alice.address, usdt.address]);
    assert.equal(nextAt, (await now(env)) + DAY);
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.claim([usdt.address], { account: alice }),
      faucet,
      "ClaimTooSoon",
      [usdt.address, nextAt]
    );
    await env.networkHelpers.time.setNextBlockTimestamp(nextAt);
    await faucet.write.claim([usdt.address], { account: alice });
    assert.equal(await usdt.read.balanceOf([alice.address]), drop * 2n);
  });

  void it("gives a confidential drop that only the claimer can read", async () => {
    await faucet.write.claimConfidential([usdt.address], { account: bob });
    const handle = await cusdt.read.confidentialBalanceOf([bob.address]);
    assert.equal(await decrypt(env, handle, cusdt.address, bob.address), drop);
    await assert.rejects(decrypt(env, handle, cusdt.address, alice.address));
    assert.equal(await usdt.read.balanceOf([faucet.address]), 0n);
  });

  void it("claims through an open-mint token such as Zama's test USDC", async () => {
    await faucet.write.claimConfidential([usdc.address], { account: alice });
    const handle = await cusdc.read.confidentialBalanceOf([alice.address]);
    assert.equal(await decrypt(env, handle, cusdc.address, alice.address), drop);
  });

  void it("claims several tokens at once, confidentially or not, within the per-call limit", async () => {
    const carol = env.carol.account;
    await faucet.write.claimMany([[usdt.address, usdc.address], true], { account: carol });
    for (const wrapper of [cusdt, cusdc]) {
      const handle = await wrapper.read.confidentialBalanceOf([carol.address]);
      assert.equal(await decrypt(env, handle, wrapper.address, carol.address), drop);
    }
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.claimMany([[usdt.address], false], { account: carol }),
      faucet,
      "ClaimTooSoon",
      [usdt.address, await faucet.read.nextClaimAt([carol.address, usdt.address])]
    );
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.claimMany([[], false], { account: carol }),
      faucet,
      "BadClaimCount",
      [0n]
    );
    const tooMany = Array.from({ length: 21 }, () => usdt.address);
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.claimMany([tooMany, false], { account: carol }),
      faucet,
      "BadClaimCount",
      [21n]
    );
    assert.equal(await faucet.read.MAX_CLAIMS_PER_CALL(), 20n);
  });

  void it("refuses unlisted tokens, tokens without a confidential version and mismatched wrappers", async () => {
    const other = await make("Test Ether", "tETH", 18);
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.claim([other.address]),
      faucet,
      "TokenNotListed",
      [other.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.claimConfidential([other.address]),
      faucet,
      "TokenNotListed",
      [other.address]
    );
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.setDrop([other.address, cusdt.address, 1n]),
      faucet,
      "WrapperMismatch",
      [other.address, cusdt.address]
    );
    await assertions.revertWithCustomError(
      faucet.write.setDrop([ZERO, ZERO, 1n]),
      faucet,
      "ZeroAddress"
    );
    await assertions.revertWithCustomError(
      faucet.write.setDrop([other.address, ZERO, 0n]),
      faucet,
      "ZeroAmount"
    );
    await faucet.write.setDrop([other.address, ZERO, 1n]);
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.claimConfidential([other.address]),
      faucet,
      "NoConfidentialVersion",
      [other.address]
    );
    await assertions.emitWithArgs(faucet.write.removeDrop([other.address]), faucet, "DropRemoved", [
      other.address,
    ]);
    await assertions.revertWithCustomErrorWithArgs(
      faucet.write.removeDrop([other.address]),
      faucet,
      "TokenNotListed",
      [other.address]
    );
  });

  void it("gives the fee drip once, only to near-empty wallets, within a daily cap", async () => {
    const fresh = env.carol.account;
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDrip({ account: fresh }),
      faucet,
      "FeeDripBalanceTooHigh"
    );
    await env.networkHelpers.setBalance(fresh.address, parseEther("0.001"));
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDrip({ account: fresh }),
      faucet,
      "FeeDripEmpty"
    );
    await faucet.write.setFeeDrip([parseEther("0.005"), parseEther("0.005"), parseEther("0.002")]);
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDrip({ account: fresh }),
      faucet,
      "FeeDripEmpty"
    );
    await assertions.emitWithArgs(
      env.owner.sendTransaction({ to: faucet.address, value: parseEther("0.02") }),
      faucet,
      "Funded",
      [env.owner.account.address, parseEther("0.02")]
    );
    await faucet.write.claimFeeDrip({ account: fresh });
    assert.equal(await faucet.read.feeDripUsed([fresh.address]), true);
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDrip({ account: fresh }),
      faucet,
      "FeeDripAlreadyUsed"
    );

    const [, , , second] = await env.viem.getWalletClients().then((w) => w.slice(4, 8));
    await env.networkHelpers.setBalance(second.account.address, parseEther("0.001"));
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDrip({ account: second.account }),
      faucet,
      "FeeDripDailyCapReached"
    );
    assert.equal((await faucet.read.feeDrip())[3], parseEther("0.005"));
    await env.networkHelpers.time.increase(DAY);
    assert.equal((await faucet.read.feeDrip())[3], 0n);
    await faucet.write.claimFeeDrip({ account: second.account });
    await env.networkHelpers.time.increase(DAY);
    const rejecting = await env.viem.deployContract("RejectingCaller");
    await assertions.revertWithCustomError(
      rejecting.write.forward([
        faucet.address,
        encodeFunctionData({ abi: faucet.abi, functionName: "claimFeeDrip" }),
      ]),
      rejecting,
      "CallFailed"
    );
  });

  void it("lets only the relayer claim the fee drip for a near-empty wallet, under the same rules", async () => {
    const wallets = await env.viem.getWalletClients();
    const relayer = wallets[8].account;
    const user = wallets[9].account;
    const rich = wallets[10].account;
    await env.networkHelpers.time.increase(DAY);
    await faucet.write.setFeeDrip([parseEther("0.005"), parseEther("0.01"), parseEther("0.002")]);
    await env.networkHelpers.setBalance(user.address, 0n);
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDripFor([user.address], { account: relayer }),
      faucet,
      "NotRelayer"
    );
    await assertions.revertWithCustomError(
      faucet.write.setRelayer([relayer.address], { account: alice }),
      faucet,
      "OwnableUnauthorizedAccount"
    );
    await assertions.emitWithArgs(
      faucet.write.setRelayer([relayer.address]),
      faucet,
      "RelayerChanged",
      [ZERO, relayer.address]
    );
    assert.equal((await faucet.read.relayer()).toLowerCase(), relayer.address.toLowerCase());
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDripFor([user.address], { account: alice }),
      faucet,
      "NotRelayer"
    );
    await assertions.emitWithArgs(
      faucet.write.claimFeeDripFor([user.address], { account: relayer }),
      faucet,
      "FeeDripped",
      [user.address, parseEther("0.005")]
    );
    assert.equal(
      await env.viem.getPublicClient().then((c) => c.getBalance({ address: user.address })),
      parseEther("0.005")
    );
    assert.equal(await faucet.read.feeDripUsed([user.address]), true);
    assert.equal(await faucet.read.feeDripUsed([relayer.address]), false);
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDripFor([user.address], { account: relayer }),
      faucet,
      "FeeDripAlreadyUsed"
    );
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDripFor([rich.address], { account: relayer }),
      faucet,
      "FeeDripBalanceTooHigh"
    );
    await faucet.write.pause();
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDripFor([rich.address], { account: relayer }),
      faucet,
      "EnforcedPause"
    );
    await faucet.write.unpause();
    await assertions.emitWithArgs(faucet.write.setRelayer([ZERO]), faucet, "RelayerChanged", [
      relayer.address,
      ZERO,
    ]);
    await assertions.revertWithCustomError(
      faucet.write.claimFeeDripFor([rich.address], { account: relayer }),
      faucet,
      "NotRelayer"
    );
  });

  void it("lets only the owner change settings, pause, withdraw and upgrade", async () => {
    await assertions.revertWithCustomError(
      faucet.write.setCooldown([1n], { account: alice }),
      faucet,
      "OwnableUnauthorizedAccount"
    );
    await assertions.emitWithArgs(faucet.write.setCooldown([2n * DAY]), faucet, "CooldownSet", [
      2n * DAY,
    ]);
    assert.equal(await faucet.read.cooldown(), 2n * DAY);
    await faucet.write.pause();
    for (const call of [
      faucet.write.claim([usdt.address], { account: bob }),
      faucet.write.claimConfidential([usdt.address], { account: bob }),
      faucet.write.claimMany([[usdt.address], true], { account: bob }),
      faucet.write.claimFeeDrip({ account: bob }),
    ]) {
      await assertions.revertWithCustomError(call, faucet, "EnforcedPause");
    }
    await faucet.write.unpause();
    await assertions.revertWithCustomError(
      faucet.write.withdrawNative([ZERO, 1n]),
      faucet,
      "ZeroAddress"
    );
    await assertions.revertWithCustomError(
      faucet.write.withdrawNative([alice.address, parseEther("100")]),
      faucet,
      "NativeTransferFailed"
    );
    await assertions.emitWithArgs(
      faucet.write.withdrawNative([alice.address, 1n]),
      faucet,
      "NativeWithdrawn",
      [alice.address, 1n]
    );
    assert.equal((await faucet.read.dropOf([usdt.address])).amount, drop);
    assert.equal(await faucet.read.version(), "1.1.0");
    const next = await env.viem.deployContract("TintFaucet");
    await assertions.revertWithCustomError(
      faucet.write.upgradeToAndCall([next.address, "0x"], { account: alice }),
      faucet,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      faucet.write.upgradeToAndCall([ZERO, "0x"]),
      faucet,
      "ZeroAddress"
    );
    await faucet.write.upgradeToAndCall([next.address, "0x"]);
    assert.equal((await faucet.read.nextClaimAt([alice.address, usdt.address])) > 0n, true);
  });
});

void describe("BnbShield", async () => {
  const env = await connect();
  const { assertions } = env.viem;
  const wbnb = await env.viem.deployContract("MockWBNB");
  const cwbnb = await deployWrapper(env, wbnb.address, "Confidential WBNB", "cWBNB");
  const proxy = await env.api.deployProxy(
    "BnbShield",
    [env.owner.account.address, wbnb.address, cwbnb.address],
    {
      kind: "uups",
    }
  );
  const shield = await env.viem.getContractAt("BnbShield", proxy.address);
  const alice = env.alice.account;

  void it("turns test BNB into confidential BNB in one step and returns the dust", async () => {
    const client = await env.viem.getPublicClient();
    const before = await client.getBalance({ address: alice.address });
    const hash = await shield.write.shield({ account: alice, value: parseEther("0.5") + 7n });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const after = await client.getBalance({ address: alice.address });
    assert.equal(before - after - receipt.gasUsed * receipt.effectiveGasPrice, parseEther("0.5"));
    assert.equal(await wbnb.read.balanceOf([shield.address]), 0n);
    const handle = await cwbnb.read.confidentialBalanceOf([alice.address]);
    assert.equal(await decrypt(env, handle, cwbnb.address, alice.address), 500_000n);
    await assert.rejects(decrypt(env, handle, cwbnb.address, env.bob.account.address));
  });

  void it("refuses less than one confidential unit, and refuses while paused", async () => {
    await assertions.revertWithCustomError(
      shield.write.shield({ account: alice, value: 5n }),
      shield,
      "NothingToShield"
    );
    await shield.write.pause();
    await assertions.revertWithCustomError(
      shield.write.shield({ account: alice, value: parseEther("1") }),
      shield,
      "EnforcedPause"
    );
    await shield.write.unpause();
  });

  void it("reverts when the dust cannot be returned", async () => {
    const caller = await env.viem.deployContract("RejectingCaller");
    const data = encodeFunctionData({ abi: shield.abi, functionName: "shield" });
    await assertions.revertWithCustomError(
      caller.write.forward([shield.address, data], { value: parseEther("0.1") + 1n }),
      caller,
      "CallFailed"
    );
    await caller.write.forward([shield.address, data], { value: parseEther("0.1") });
  });

  void it("checks its setup and knows its tokens", async () => {
    assert.equal((await shield.read.wbnb()).toLowerCase(), wbnb.address.toLowerCase());
    assert.equal((await shield.read.confidentialBnb()).toLowerCase(), cwbnb.address.toLowerCase());
    assert.equal(await shield.read.version(), "1.0.0");
    const other = await env.viem.deployContract("MockWBNB");
    await assert.rejects(
      env.api.deployProxy("BnbShield", [env.owner.account.address, other.address, cwbnb.address], {
        kind: "uups",
      })
    );
    await assert.rejects(
      env.api.deployProxy(
        "BnbShield",
        [env.owner.account.address, "0x0000000000000000000000000000000000000000", cwbnb.address],
        { kind: "uups" }
      )
    );
    const next = await env.viem.deployContract("BnbShield");
    await assertions.revertWithCustomError(
      shield.write.upgradeToAndCall([next.address, "0x"], { account: alice }),
      shield,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      shield.write.upgradeToAndCall([ZERO, "0x"]),
      shield,
      "ZeroAddress"
    );
    await shield.write.upgradeToAndCall([next.address, "0x"]);
  });
});
