import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { connect, PRICE } from "../fixtures.js";
import { deployPrices, now, pythUpdate, ZERO } from "../helpers.js";

const TSLA = "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1" as const;
const TOKEN_A = "0x00000000000000000000000000000000000000a1" as const;
const TOKEN_B = "0x00000000000000000000000000000000000000b2" as const;
const TOKEN_C = "0x00000000000000000000000000000000000000c3" as const;

void describe("TintPrices", async () => {
  const env = await connect();
  const { pyth, prices } = await deployPrices(env);
  const { assertions } = env.viem;

  void it("returns a fixed price as fresh", async () => {
    await prices.write.setFixedSource([TOKEN_A, PRICE("1")]);
    const [price, updatedAt] = await prices.read.priceOf([TOKEN_A]);
    assert.equal(price, PRICE("1"));
    assert.equal(updatedAt, await now(env));
  });

  void it("normalises Chainlink feeds to 8 decimals and checks freshness and sign", async () => {
    const feed8 = await env.viem.deployContract("MockChainlinkFeed", [8, PRICE("49781.77")]);
    const feed18 = await env.viem.deployContract("MockChainlinkFeed", [
      18,
      1581_590000000000000000n,
    ]);
    await prices.write.setChainlinkSource([TOKEN_A, feed8.address, 3600n]);
    await prices.write.setChainlinkSource([TOKEN_B, feed18.address, 3600n]);
    assert.equal((await prices.read.priceOf([TOKEN_A]))[0], PRICE("49781.77"));
    assert.equal((await prices.read.priceOf([TOKEN_B]))[0], PRICE("1581.59"));
    assert.equal(await prices.read.currentPrice([TOKEN_B]), PRICE("1581.59"));
    await feed8.write.set([PRICE("1"), (await now(env)) - 3601n]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_A]),
      prices,
      "PriceUnavailable",
      [TOKEN_A]
    );
    await feed8.write.set([PRICE("1"), await now(env)]);
    await feed8.write.setRound([2n, 1n, false]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_A]),
      prices,
      "PriceUnavailable",
      [TOKEN_A]
    );
    await feed8.write.setRound([2n, 2n, true]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_A]),
      prices,
      "PriceUnavailable",
      [TOKEN_A]
    );
    await feed8.write.setRound([2n, 2n, false]);
    await feed8.write.set([0n, await now(env)]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_A]),
      prices,
      "InvalidPrice",
      [TOKEN_A]
    );
    await feed8.write.set([-5n, await now(env)]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_A]),
      prices,
      "InvalidPrice",
      [TOKEN_A]
    );
  });

  void it("uses Pyth when fresh, the published price when Pyth is stale or missing, and fails when neither is usable", async () => {
    await prices.write.setPythSource([TOKEN_C, TSLA, 3600n]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
    await prices.write.setPublishedPrice([TOKEN_C, PRICE("250")]);
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("250"));

    const t = await now(env);
    const update = await pythUpdate(pyth, TSLA, 41_234_000n, -5, t);
    const fee = await prices.read.pythUpdateFee([[update]]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.updatePyth([[update]], { value: fee + 1n }),
      prices,
      "WrongUpdateFee",
      [fee + 1n, fee]
    );
    await prices.write.updatePyth([[update]], { value: fee });
    const [price, updatedAt] = await prices.read.priceOf([TOKEN_C]);
    assert.equal(price, PRICE("412.34"));
    assert.equal(updatedAt, t);

    const wide = await pythUpdate(pyth, TSLA, 41_234_000n, -5, t + 1n, 2_100_000n);
    await prices.write.updatePyth([[wide]], { value: fee });
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("250"));
    const narrow = await pythUpdate(pyth, TSLA, 41_234_000n, -5, t + 2n, 2_000_000n);
    await prices.write.updatePyth([[narrow]], { value: fee });
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("412.34"));

    await env.networkHelpers.time.increase(3601);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
    await prices.write.setPublishedPrice([TOKEN_C, PRICE("260")]);
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("260"));
    await env.networkHelpers.time.increase(3601);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
  });

  void it("scales Pyth prices with large exponents", async () => {
    const id = "0x00000000000000000000000000000000000000000000000000000000000000aa" as const;
    await prices.write.setPythSource([TOKEN_A, id, 3600n]);
    const update = await pythUpdate(pyth, id, 2n, 2, await now(env));
    await prices.write.updatePyth([[update]], {
      value: await prices.read.pythUpdateFee([[update]]),
    });
    assert.equal((await prices.read.priceOf([TOKEN_A]))[0], PRICE("200"));
    const tiny = await pythUpdate(pyth, id, 5n, -12, (await now(env)) + 1n);
    await prices.write.updatePyth([[tiny]], { value: await prices.read.pythUpdateFee([[tiny]]) });
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_A]),
      prices,
      "InvalidPrice",
      [TOKEN_A]
    );
    for (const [expo, offset] of [
      [11, 2n],
      [-45, 3n],
    ] as const) {
      const extreme = await pythUpdate(pyth, id, 5n, expo, (await now(env)) + offset);
      await prices.write.updatePyth([[extreme]], {
        value: await prices.read.pythUpdateFee([[extreme]]),
      });
      await assertions.revertWithCustomErrorWithArgs(
        prices.read.priceOf([TOKEN_A]),
        prices,
        "InvalidPrice",
        [TOKEN_A]
      );
    }
  });

  void it("rejects bad settings and non-owners", async () => {
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([ZERO]),
      prices,
      "NoSource",
      [ZERO]
    );
    await assertions.revertWithCustomError(
      prices.write.setFixedSource([ZERO, 1n]),
      prices,
      "ZeroAddress"
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setFixedSource([TOKEN_A, 0n]),
      prices,
      "InvalidPrice",
      [TOKEN_A]
    );
    await assertions.revertWithCustomError(
      prices.write.setChainlinkSource([TOKEN_A, ZERO, 1n]),
      prices,
      "ZeroAddress"
    );
    await assertions.revertWithCustomError(
      prices.write.setPythSource([ZERO, TSLA, 1n]),
      prices,
      "ZeroAddress"
    );
    await prices.write.setFixedSource([TOKEN_B, PRICE("1")]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setPublishedPrice([TOKEN_B, 1n]),
      prices,
      "NotPythSource",
      [TOKEN_B]
    );
    await prices.write.setPythSource([TOKEN_B, TSLA, 1n]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setPublishedPrice([TOKEN_B, 0n]),
      prices,
      "InvalidPrice",
      [TOKEN_B]
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setFixedSource([TOKEN_A, 1n], { account: env.alice.account }),
      prices,
      "OwnableUnauthorizedAccount",
      [env.alice.account.address]
    );
  });

  void it("removes a source", async () => {
    await prices.write.setFixedSource([TOKEN_A, PRICE("2")]);
    await assertions.emitWithArgs(prices.write.removeSource([TOKEN_A]), prices, "SourceRemoved", [
      TOKEN_A,
    ]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.removeSource([TOKEN_A]),
      prices,
      "NoSource",
      [TOKEN_A]
    );
  });

  void it("knows its version and Pyth address, and only the owner can upgrade", async () => {
    assert.equal(await prices.read.version(), "1.0.0");
    assert.equal((await prices.read.pyth()).toLowerCase(), pyth.address.toLowerCase());
    const next = await env.viem.deployContract("TintPrices");
    await assertions.revertWithCustomError(
      prices.write.upgradeToAndCall([next.address, "0x"], { account: env.alice.account }),
      prices,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      prices.write.upgradeToAndCall([ZERO, "0x"]),
      prices,
      "ZeroAddress"
    );
    await prices.write.upgradeToAndCall([next.address, "0x"]);
    assert.equal((await prices.read.sourceOf([TOKEN_B])).kind, 3);
  });

  void it("refuses a zero Pyth address", async () => {
    await assert.rejects(
      env.api.deployProxy("TintPrices", [env.owner.account.address, ZERO], { kind: "uups" })
    );
  });
});
