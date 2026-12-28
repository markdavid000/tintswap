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

  void it("uses a fresh, confident Pyth price and refuses one that is stale, unsure or missing", async () => {
    await prices.write.setPythSource([TOKEN_C, TSLA, 60n]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );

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
    assert.equal(await prices.read.currentPrice([TOKEN_C]), PRICE("412.34"));

    const unsure = await pythUpdate(pyth, TSLA, 41_234_000n, -5, t + 1n, 412_341n);
    await prices.write.updatePyth([[unsure]], { value: fee });
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
    const sure = await pythUpdate(pyth, TSLA, 41_234_000n, -5, t + 2n, 412_340n);
    await prices.write.updatePyth([[sure]], { value: fee });
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("412.34"));

    const older = await pythUpdate(pyth, TSLA, 30_000_000n, -5, t);
    await prices.write.updatePyth([[older]], { value: fee });
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("412.34"));

    await env.networkHelpers.time.increaseTo(t + 2n + 60n);
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("412.34"));
    await env.networkHelpers.time.increaseTo(t + 2n + 61n);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );

    const negative = await pythUpdate(pyth, TSLA, -1n, -5, await now(env));
    await prices.write.updatePyth([[negative]], { value: fee });
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
  });

  void it("scales Pyth prices with large exponents", async () => {
    const id = "0x00000000000000000000000000000000000000000000000000000000000000aa" as const;
    await prices.write.setPythSource([TOKEN_A, id, 60n]);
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
      prices.write.setPythSource([ZERO, TSLA, 1n]),
      prices,
      "ZeroAddress"
    );
    for (const maxAge of [0n, 121n]) {
      await assertions.revertWithCustomErrorWithArgs(
        prices.write.setPythSource([TOKEN_B, TSLA, maxAge]),
        prices,
        "InvalidMaxAge",
        [maxAge]
      );
    }
    await assertions.emitWithArgs(
      prices.write.setPythSource([TOKEN_B, TSLA, 120n]),
      prices,
      "PythSourceSet",
      [TOKEN_B, TSLA, 120n]
    );
    assert.equal(await prices.read.MAX_PRICE_AGE(), 120n);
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
    assert.equal((await prices.read.sourceOf([TOKEN_B])).kind, 2);
  });

  void it("refuses a zero Pyth address", async () => {
    await assert.rejects(
      env.api.deployProxy("TintPrices", [env.owner.account.address, ZERO], { kind: "uups" })
    );
  });
});
