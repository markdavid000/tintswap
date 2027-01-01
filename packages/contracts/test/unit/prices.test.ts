import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { connect, PRICE } from "../fixtures.js";
import { concat, type Hex, toHex } from "viem";
import {
  deployPrices,
  deployPricesWith,
  feedId,
  now,
  proPayload,
  pythUpdate,
  signed,
  ZERO,
} from "../helpers.js";

const TSLA_CORE = "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1" as const;

const TSLA = feedId(1435);
const TOKEN_A = "0x00000000000000000000000000000000000000a1" as const;
const TOKEN_B = "0x00000000000000000000000000000000000000b2" as const;
const TOKEN_C = "0x00000000000000000000000000000000000000c3" as const;
const TOKEN_D = "0x00000000000000000000000000000000000000d4" as const;
const TOKEN_E = "0x00000000000000000000000000000000000000e5" as const;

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

  void it("quotes a fixed price with no confidence band, as fresh", async () => {
    await prices.write.setFixedSource([TOKEN_A, PRICE("1")]);
    assert.deepEqual(await prices.read.quoteOf([TOKEN_A]), [PRICE("1"), 0n, await now(env)]);
  });

  void it("quotes a Pyth price with its confidence and publish time, both in price units", async () => {
    const id = feedId(1436);
    await prices.write.setPythSource([TOKEN_D, id, 60n]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.quoteOf([TOKEN_D]),
      prices,
      "PriceUnavailable",
      [TOKEN_D]
    );
    const t = await now(env);
    const update = pythUpdate(id, 41_234_000n, -5, t, 41_234n);
    await prices.write.updatePyth([[update]], {
      value: await prices.read.pythUpdateFee([[update]]),
    });
    assert.deepEqual(await prices.read.quoteOf([TOKEN_D]), [PRICE("412.34"), PRICE("0.41234"), t]);
    const large = pythUpdate(id, 4n, 2, t + 1n, 0n);
    await prices.write.updatePyth([[large]], { value: await prices.read.pythUpdateFee([[large]]) });
    assert.deepEqual(await prices.read.quoteOf([TOKEN_D]), [PRICE("400"), 0n, t + 1n]);
    const fine = pythUpdate(id, 412_340_000_000n, -12, t + 2n, 1n);
    await prices.write.updatePyth([[fine]], { value: await prices.read.pythUpdateFee([[fine]]) });
    assert.deepEqual(await prices.read.quoteOf([TOKEN_D]), [PRICE("0.41234"), 0n, t + 2n]);
    await env.networkHelpers.time.increaseTo(t + 2n + 61n);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.quoteOf([TOKEN_D]),
      prices,
      "PriceUnavailable",
      [TOKEN_D]
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.quoteOf([TOKEN_E]),
      prices,
      "NoSource",
      [TOKEN_E]
    );
    await prices.write.removeSource([TOKEN_D]);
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
    const update = pythUpdate(TSLA, 41_234_000n, -5, t);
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

    const unsure = pythUpdate(TSLA, 41_234_000n, -5, t + 1n, 412_341n);
    await prices.write.updatePyth([[unsure]], { value: fee });
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
    const sure = pythUpdate(TSLA, 41_234_000n, -5, t + 2n, 412_340n);
    await prices.write.updatePyth([[sure]], { value: fee });
    assert.equal((await prices.read.priceOf([TOKEN_C]))[0], PRICE("412.34"));

    const older = pythUpdate(TSLA, 30_000_000n, -5, t);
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

    const negative = pythUpdate(TSLA, -1n, -5, await now(env));
    await prices.write.updatePyth([[negative]], { value: fee });
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
  });

  void it("scales Pyth prices with large exponents", async () => {
    const id = feedId(170);
    await prices.write.setPythSource([TOKEN_A, id, 60n]);
    const update = pythUpdate(id, 2n, 2, await now(env));
    await prices.write.updatePyth([[update]], {
      value: await prices.read.pythUpdateFee([[update]]),
    });
    assert.equal((await prices.read.priceOf([TOKEN_A]))[0], PRICE("200"));
    const tiny = pythUpdate(id, 5n, -12, (await now(env)) + 1n);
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
      const extreme = pythUpdate(id, 5n, expo, (await now(env)) + offset);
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
    assert.equal(await prices.read.version(), "1.3.0");
    assert.equal((await prices.read.PYTH_PRO()).toLowerCase(), pyth.address.toLowerCase());
    const next = await env.viem.deployContract("TintPrices", [pyth.address]);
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

  void it("stores every feed of one update and ignores one it can't trust or read", async () => {
    const btc = feedId(1);
    const bnb = feedId(15);
    await prices.write.setPythSource([TOKEN_A, btc, 60n]);
    await prices.write.setPythSource([TOKEN_B, bnb, 60n]);
    const t = await now(env);
    const both = signed(
      proPayload(
        [
          { id: btc, price: 4_898_872_423_733n, expo: -8, conf: 4_143_176_267n },
          { id: bnb, price: 46_024_154_207n, expo: -8, conf: 36_745_793n },
        ],
        t
      )
    );
    const fee = await prices.read.pythUpdateFee([[both]]);
    assert.equal(fee, 1n);
    await assertions.emitWithArgs(
      prices.write.updatePyth([[both]], { value: fee }),
      prices,
      "PriceStored",
      [15, 46_024_154_207n, -8, t]
    );
    assert.equal(await prices.read.currentPrice([TOKEN_A]), 4_898_872_423_733n);
    assert.equal(await prices.read.currentPrice([TOKEN_B]), 46_024_154_207n);
    assert.equal((await prices.read.storedPrice([1])).confidence, 4_143_176_267n);

    const twoUpdates = [pythUpdate(btc, 1n, 0, t + 1n), pythUpdate(bnb, 1n, 0, t + 1n)];
    assert.equal(await prices.read.pythUpdateFee([twoUpdates]), 2n);

    await assertions.revertWithCustomError(
      prices.write.updatePyth([[signed(proPayload([], t), ZERO)]], { value: 1n }),
      pyth,
      "BadSignature"
    );
    for (const unreadable of [
      signed("0x00000000"),
      signed("0x93c7d375"),
      signed(concat([proPayload([], t), "0x00"])),
    ]) {
      await assertions.revertWithCustomError(
        prices.write.updatePyth([[unreadable]], { value: 1n }),
        prices,
        "UnreadableUpdate"
      );
    }
    const strange = signed(
      concat([
        "0x93c7d375",
        toHex(t * 1_000_000n, { size: 8 }),
        "0x03",
        "0x01",
        "0x00000001",
        "0x01",
        "0x09",
      ])
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.updatePyth([[strange]], { value: 1n }),
      prices,
      "UnknownProperty",
      [9]
    );
  });

  void it("prices two tokens from one shared feed and stores a feed named twice only once", async () => {
    const eth = feedId(2);
    await prices.write.setPythSource([TOKEN_D, eth, 60n]);
    await prices.write.setPythSource([TOKEN_E, eth, 60n]);
    const t = await now(env);
    const twice = signed(
      proPayload(
        [
          { id: eth, price: 300_000_000_000n, expo: -8 },
          { id: eth, price: 100_000_000_000n, expo: -8 },
        ],
        t
      )
    );
    await prices.write.updatePyth([[twice]], { value: await prices.read.pythUpdateFee([[twice]]) });
    assert.equal(await prices.read.currentPrice([TOKEN_D]), 300_000_000_000n);
    assert.equal(await prices.read.currentPrice([TOKEN_E]), 300_000_000_000n);
    assert.equal((await prices.read.storedPrice([2])).publishTime, t);
  });

  void it("refuses feed ids that are not Pyth Pro ids", async () => {
    for (const bad of [feedId(0), feedId(2 ** 32), TSLA_CORE]) {
      await assertions.revertWithCustomErrorWithArgs(
        prices.write.setPythSource([TOKEN_A, bad, 60n]),
        prices,
        "InvalidFeedId",
        [bad]
      );
    }
  });

  void it("refuses a Pyth Pro contract that can't answer its fee or names no signer", async () => {
    const noFee = await deployPricesWith(env, env.alice.account.address);
    await assertions.revertWithCustomError(
      noFee.read.pythUpdateFee([[]]),
      noFee,
      "UnreadableUpdate"
    );
    const unsigned = await env.viem.deployContract("PythProMock", [0n, ZERO]);
    const noSigner = await deployPricesWith(env, unsigned.address);
    await assertions.revertWithCustomError(
      noSigner.write.updatePyth([[signed(proPayload([], await now(env)), ZERO)]]),
      noSigner,
      "UnreadableUpdate"
    );
  });

  void it("refuses a feed that leaves out its price, exponent or confidence", async () => {
    const id = feedId(2);
    await prices.write.setPythSource([TOKEN_B, id, 60n]);
    const t = await now(env);
    const good = pythUpdate(id, 100_000_000n, -8, t, 10_000n);
    await prices.write.updatePyth([[good]], { value: 1n });
    const price = ["0x00", toHex(100_000_000n, { size: 8 })] as const;
    const exponent = ["0x04", toHex(BigInt.asUintN(16, -8n), { size: 2 })] as const;
    const confidence = ["0x05", toHex(10_000n, { size: 8 })] as const;
    const partial = (properties: readonly (readonly [Hex, Hex])[], at: bigint) =>
      signed(
        concat([
          "0x93c7d375",
          toHex(at * 1_000_000n, { size: 8 }),
          "0x03",
          "0x01",
          toHex(2, { size: 4 }),
          toHex(properties.length, { size: 1 }),
          ...properties.flat(),
        ])
      );
    for (const [offset, properties] of [
      [1n, [price]],
      [2n, [price, confidence]],
      [3n, [price, exponent]],
      [4n, [exponent, confidence]],
      [5n, [price, price, exponent]],
    ] as const) {
      await assertions.revertWithCustomErrorWithArgs(
        prices.write.updatePyth([[partial(properties, t + offset)]], { value: 1n }),
        prices,
        "IncompleteFeed",
        [2]
      );
    }
    assert.equal(await prices.read.currentPrice([TOKEN_B]), PRICE("1"));
    await prices.write.updatePyth([[partial([confidence, price, exponent], t + 6n)]], {
      value: 1n,
    });
    assert.equal((await prices.read.storedPrice([2])).publishTime, t + 6n);
    assert.equal(await prices.read.currentPrice([TOKEN_B]), PRICE("1"));
  });

  void it("refuses a zero Pyth address", async () => {
    await assert.rejects(env.viem.deployContract("TintPrices", [ZERO]));
  });
});
