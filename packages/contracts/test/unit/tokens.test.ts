import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAbi, parseUnits, keccak256, toHex } from "viem";
import { connect, decrypt, deployTestTokens, deployWrapper, encrypt } from "../fixtures.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));

void describe("TestToken", async () => {
  const env = await connect();
  const { make, beacon } = await deployTestTokens(env);
  const btc = await make("Test Bitcoin", "tBTC", 8);

  void it("has its name, symbol, decimals and version", async () => {
    assert.equal(await btc.read.name(), "Test Bitcoin");
    assert.equal(await btc.read.symbol(), "tBTC");
    assert.equal(await btc.read.decimals(), 8);
    assert.equal(await btc.read.version(), "1.0.0");
  });

  void it("lets only a minter mint", async () => {
    await env.viem.assertions.revertWithCustomError(
      btc.write.mint([env.alice.account.address, 1n], { account: env.alice.account }),
      btc,
      "AccessControlUnauthorizedAccount"
    );
    await btc.write.grantRole([MINTER_ROLE, env.owner.account.address]);
    await btc.write.mint([env.alice.account.address, parseUnits("1", 8)]);
    assert.equal(await btc.read.balanceOf([env.alice.account.address]), parseUnits("1", 8));
  });

  void it("cannot be initialised twice", async () => {
    await env.viem.assertions.revertWithCustomError(
      btc.write.initialize(["x", "x", 1, env.alice.account.address]),
      btc,
      "InvalidInitialization"
    );
  });

  void it("refuses a zero admin", async () => {
    await assert.rejects(
      env.api.deployBeaconProxy(beacon.address, "TestToken", [
        "x",
        "x",
        1,
        "0x0000000000000000000000000000000000000000",
      ])
    );
  });

  void it("upgrades every token at once through the beacon and keeps balances", async () => {
    const eth = await make("Test Ether", "tETH", 18);
    await eth.write.grantRole([MINTER_ROLE, env.owner.account.address]);
    await eth.write.mint([env.bob.account.address, 5n]);
    const v2 = await env.viem.deployContract("TestTokenV2Mock");
    const beaconAbi = parseAbi(["function upgradeTo(address)"]);
    await assert.rejects(
      env.alice.writeContract({
        address: beacon.address,
        abi: beaconAbi,
        functionName: "upgradeTo",
        args: [v2.address],
      })
    );
    await env.owner.writeContract({
      address: beacon.address,
      abi: beaconAbi,
      functionName: "upgradeTo",
      args: [v2.address],
    });
    const ethV2 = await env.viem.getContractAt("TestTokenV2Mock", eth.address);
    const btcV2 = await env.viem.getContractAt("TestTokenV2Mock", btc.address);
    assert.equal(await ethV2.read.newFeature(), "v2");
    assert.equal(await btcV2.read.newFeature(), "v2");
    assert.equal(await ethV2.read.balanceOf([env.bob.account.address]), 5n);
    assert.equal(await btcV2.read.decimals(), 8);
  });
});

void describe("ConfidentialToken", async () => {
  const env = await connect();
  const { make } = await deployTestTokens(env);
  const eth = await make("Test Ether", "tETH", 18);
  await eth.write.grantRole([MINTER_ROLE, env.owner.account.address]);
  const ceth = await deployWrapper(env, eth.address, "Confidential Test ETH", "ctETH");
  const alice = env.alice.account.address;
  const bob = env.bob.account.address;
  const carol = env.carol.account.address;

  void it("caps decimals at 6", async () => {
    assert.equal(await ceth.read.decimals(), 6);
    assert.equal(await ceth.read.rate(), 10n ** 12n);
  });

  void it("wraps whole units and keeps the dust with the sender", async () => {
    const amount = parseUnits("2", 18) + 123n;
    await eth.write.mint([alice, amount]);
    await eth.write.approve([ceth.address, amount], { account: env.alice.account });
    await ceth.write.wrap([alice, amount], { account: env.alice.account });
    const balance = await ceth.read.confidentialBalanceOf([alice]);
    assert.equal(await decrypt(env, balance, ceth.address, alice), 2_000_000n);
    assert.equal(await eth.read.balanceOf([alice]), 123n);
  });

  void it("sends privately, and only the sender and receiver can read it", async () => {
    const input = await encrypt(env, 500_000n, ceth.address, alice);
    await ceth.write.confidentialTransfer([bob, input.externalEuint64, input.inputProof], {
      account: env.alice.account,
    });
    const bobBalance = await ceth.read.confidentialBalanceOf([bob]);
    assert.equal(await decrypt(env, bobBalance, ceth.address, bob), 500_000n);
    await assert.rejects(decrypt(env, bobBalance, ceth.address, carol));
    await assert.rejects(decrypt(env, bobBalance, ceth.address, alice));
  });

  void it("moves nothing when the amount is more than the balance", async () => {
    const input = await encrypt(env, 9_000_000n, ceth.address, bob);
    await ceth.write.confidentialTransfer([carol, input.externalEuint64, input.inputProof], {
      account: env.bob.account,
    });
    assert.equal(
      await decrypt(env, await ceth.read.confidentialBalanceOf([bob]), ceth.address, bob),
      500_000n
    );
    assert.equal(
      await decrypt(env, await ceth.read.confidentialBalanceOf([carol]), ceth.address, carol),
      0n
    );
  });
});
