import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keccak256, toHex, zeroHash } from "viem";
import { checkHandOver, finishHandOver, startHandOver } from "../../scripts/hand-over.js";
import { connect, DAY, deployTestTokens } from "../fixtures.js";
import { PYTH_SIGNER } from "../helpers.js";

const MINTER_ROLE = keccak256(toHex("MINTER_ROLE"));

void describe("handing ownership to the owner wallet", async () => {
  const env = await connect();
  const publicClient = await env.viem.getPublicClient();
  const deployer = env.owner;
  const owner = env.alice;
  const { beacon, make } = await deployTestTokens(env);
  const token = await make("TintSwap Bitcoin", "tBTC", 18);
  await token.write.grantRole([MINTER_ROLE, deployer.account.address]);
  const faucetProxy = await env.api.deployProxy("TintFaucet", [deployer.account.address, DAY], {
    kind: "uups",
  });
  const pyth = await env.viem.deployContract("PythProMock", [1n, PYTH_SIGNER]);
  const pricesProxy = await env.api.deployProxy("TintPrices", [deployer.account.address], {
    kind: "uups",
    constructorArgs: [pyth.address],
  });
  const faucet = await env.viem.getContractAt("TintFaucet", faucetProxy.address);
  const targets = {
    proxies: [faucetProxy.address, pricesProxy.address],
    beacon: beacon.address,
    testTokens: [token.address],
  };

  void it("reports every power the deployer still holds before the hand-over", async () => {
    const problems = await checkHandOver(
      publicClient,
      owner.account.address,
      deployer.account.address,
      targets
    );
    assert.equal(problems.length, 6);
  });

  void it("moves every owner and admin role, then leaves the deployer with nothing", async () => {
    const started = await startHandOver(publicClient, deployer, owner.account.address, targets);
    assert.equal(started, 4);
    assert.equal((await faucet.read.owner()).toLowerCase(), deployer.account.address.toLowerCase());
    assert.equal(
      (await faucet.read.pendingOwner()).toLowerCase(),
      owner.account.address.toLowerCase()
    );
    assert.ok(
      (await checkHandOver(publicClient, owner.account.address, deployer.account.address, targets))
        .length > 0
    );

    const finished = await finishHandOver(publicClient, owner, deployer.account.address, targets);
    assert.equal(finished, 4);
    assert.deepEqual(
      await checkHandOver(publicClient, owner.account.address, deployer.account.address, targets),
      []
    );
    assert.equal(await token.read.hasRole([zeroHash, deployer.account.address]), false);
  });

  void it("stops the deployer from minting or upgrading afterwards", async () => {
    await env.viem.assertions.revertWithCustomError(
      token.write.mint([deployer.account.address, 1n]),
      token,
      "AccessControlUnauthorizedAccount"
    );
    await env.viem.assertions.revertWithCustomError(
      faucet.write.upgradeToAndCall([pricesProxy.address, "0x"]),
      faucet,
      "OwnableUnauthorizedAccount"
    );
  });

  void it("changes nothing when run again", async () => {
    assert.equal(await startHandOver(publicClient, deployer, owner.account.address, targets), 0);
    assert.equal(await finishHandOver(publicClient, owner, deployer.account.address, targets), 0);
  });

  void it("refuses to hand over to the deployer itself", async () => {
    await assert.rejects(
      startHandOver(publicClient, deployer, deployer.account.address, targets),
      /different wallet/
    );
  });
});
